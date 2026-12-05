//! Read database storage facts and switch the active data directory safely.

use std::ffi::OsString;
use std::fs;
use std::path::{Path, PathBuf};

use sqlx::{Row, SqlitePool};
use time::format_description::well_known::Rfc3339;
use time::OffsetDateTime;
use uuid::Uuid;

use crate::errors::AppError;
use crate::infrastructure::data_location::{self, DataLocation};
use crate::infrastructure::database::connection::{
    connect_encrypted_at, hex_encode, DATABASE_FILE,
};
use crate::infrastructure::database::DatabaseKey;

use super::error::StorageError;
use super::model::{StorageInfo, SwitchDataLocationResult};

const VAULT_FILE: &str = "vault.json";

pub async fn info(pool: &SqlitePool, location: &DataLocation) -> Result<StorageInfo, AppError> {
    let database_path = location.data_dir().join(DATABASE_FILE);
    let wal_path = sidecar_path(&database_path, "-wal");
    let shm_path = sidecar_path(&database_path, "-shm");

    let sqlite_version: String = sqlx::query_scalar("SELECT sqlite_version()")
        .fetch_one(pool)
        .await?;
    let journal_mode: String = sqlx::query_scalar("PRAGMA journal_mode")
        .fetch_one(pool)
        .await?;
    // SQLCipher returns page_size as TEXT while plain SQLite returns INTEGER.
    let page_size = pragma_i64(pool, "page_size").await?;
    let page_count = pragma_i64(pool, "page_count").await?;
    let freelist_count = pragma_i64(pool, "freelist_count").await?;
    let table_count: i64 = sqlx::query_scalar(
        "SELECT COUNT(*)
         FROM sqlite_master
         WHERE type = 'table'
           AND name NOT LIKE 'sqlite_%'
           AND name != '_sqlx_migrations'",
    )
    .fetch_one(pool)
    .await?;
    let migration_count: i64 =
        sqlx::query_scalar("SELECT COUNT(*) FROM _sqlx_migrations WHERE success = 1")
            .fetch_one(pool)
            .await?;
    let latest_migration: Option<String> = sqlx::query_scalar(
        "SELECT version || ': ' || description
         FROM _sqlx_migrations
         WHERE success = 1
         ORDER BY version DESC
         LIMIT 1",
    )
    .fetch_optional(pool)
    .await?;

    let association_count: i64 = sqlx::query_scalar("SELECT COUNT(*) FROM association")
        .fetch_one(pool)
        .await?;
    let user_count: i64 = sqlx::query_scalar("SELECT COUNT(*) FROM app_user")
        .fetch_one(pool)
        .await?;
    let stage_count: i64 = sqlx::query_scalar("SELECT COUNT(*) FROM stage")
        .fetch_one(pool)
        .await?;
    let audit_count: i64 = sqlx::query_scalar("SELECT COUNT(*) FROM audit_log")
        .fetch_one(pool)
        .await?;

    Ok(StorageInfo {
        database_path: display_path(&database_path),
        database_exists: database_path.is_file(),
        database_size_bytes: file_len(&database_path),
        wal_size_bytes: file_len(&wal_path),
        shm_size_bytes: file_len(&shm_path),
        modified_at: modified_at(&database_path),
        data_directory: display_path(location.data_dir()),
        default_directory: display_path(location.default_dir()),
        location_file: display_path(&location.location_file()),
        location_file_exists: location.location_file().is_file(),
        is_custom: location.is_custom(),
        sqlite_version,
        journal_mode,
        page_size,
        page_count,
        freelist_count,
        table_count,
        migration_count,
        latest_migration,
        association_count,
        user_count,
        stage_count,
        audit_count,
    })
}

pub async fn switch_location(
    pool: &SqlitePool,
    location: &DataLocation,
    target_directory: &str,
    database_key: Option<&DatabaseKey>,
) -> Result<SwitchDataLocationResult, AppError> {
    let target = target_directory.trim();
    if target.is_empty() {
        return Err(StorageError::RelativeDirectory.into());
    }

    let target = PathBuf::from(target);
    data_location::DataLocation::validate_target(&target).map_err(|error| {
        tracing::warn!(?error, "invalid data location target");
        StorageError::from(error)
    })?;

    let current = fs::canonicalize(location.data_dir()).map_err(|error| {
        tracing::error!(?error, "could not resolve current data directory");
        StorageError::Io
    })?;
    let target_canonical = fs::canonicalize(&target).map_err(|error| {
        tracing::error!(?error, "could not resolve target data directory");
        StorageError::Io
    })?;

    if current == target_canonical {
        return Ok(SwitchDataLocationResult {
            data_directory: display_path(location.data_dir()),
            database_path: display_path(&location.data_dir().join(DATABASE_FILE)),
            restart_required: false,
            backup_path: None,
        });
    }

    let target_database = target.join(DATABASE_FILE);
    let backup_path = copy_database(pool, &target, &target_database, database_key).await?;
    copy_keystore(location, &target)?;

    location.switch_to(&target).map_err(|error| {
        tracing::error!(?error, "could not update data location pointer");
        StorageError::from(error)
    })?;

    Ok(SwitchDataLocationResult {
        data_directory: display_path(&target),
        database_path: display_path(&target_database),
        restart_required: true,
        backup_path: backup_path.as_deref().map(display_path),
    })
}

async fn copy_database(
    pool: &SqlitePool,
    target_dir: &Path,
    target_database: &Path,
    database_key: Option<&DatabaseKey>,
) -> Result<Option<PathBuf>, AppError> {
    let temp_path = target_dir.join(format!(".boda-registry-copy-{}.db", Uuid::new_v4()));

    if let Some(key) = database_key {
        let mut connection = match pool.acquire().await {
            Ok(connection) => connection,
            Err(error) => {
                tracing::error!(?error, "could not acquire database connection for copy");
                return Err(StorageError::CopyFailed.into());
            }
        };
        let key_literal = format!("x'{}'", hex_encode(key));
        let attach = sqlx::query("ATTACH DATABASE ? AS copied KEY ?")
            .bind(display_path(&temp_path))
            .bind(key_literal)
            .execute(&mut *connection)
            .await;

        if let Err(error) = attach {
            let _ = fs::remove_file(&temp_path);
            tracing::error!(?error, "could not attach encrypted database copy");
            return Err(StorageError::CopyFailed.into());
        }

        let export = sqlx::query("SELECT sqlcipher_export('copied')")
            .fetch_all(&mut *connection)
            .await;
        let _ = sqlx::query("DETACH DATABASE copied")
            .execute(&mut *connection)
            .await;
        drop(connection);

        if let Err(error) = export {
            let _ = fs::remove_file(&temp_path);
            tracing::error!(?error, "could not export encrypted database copy");
            return Err(StorageError::CopyFailed.into());
        }

        let verified = verify_encrypted_copy(&temp_path, key).await;
        if let Err(error) = verified {
            let _ = fs::remove_file(&temp_path);
            tracing::error!(?error, "encrypted database copy verification failed");
            return Err(StorageError::CopyFailed.into());
        }
    } else {
        sqlx::query("VACUUM INTO ?")
            .bind(display_path(&temp_path))
            .execute(pool)
            .await
            .map_err(|error| {
                tracing::error!(?error, "could not create database copy");
                StorageError::CopyFailed
            })?;
    }

    let backup_path = if target_database.exists() {
        let backup = target_database.with_file_name(format!(
            "{DATABASE_FILE}.backup-{}-{}",
            OffsetDateTime::now_utc().unix_timestamp(),
            Uuid::new_v4()
        ));

        if let Err(error) = fs::rename(target_database, &backup) {
            tracing::error!(?error, "could not move existing database to backup");
            let _ = fs::remove_file(&temp_path);
            return Err(StorageError::Io.into());
        }

        // WAL/SHM files belong to the old database. Leaving them behind makes SQLCipher treat the
        // newly copied database as corrupt.
        for suffix in ["-wal", "-shm"] {
            let sidecar = sidecar_path(target_database, suffix);
            if sidecar.exists() {
                let backup_sidecar = sidecar_path(&backup, suffix);
                if let Err(error) = fs::rename(&sidecar, &backup_sidecar) {
                    tracing::error!(?error, "could not move existing database sidecar to backup");
                    let _ = fs::rename(&backup, target_database);
                    let _ = fs::remove_file(&temp_path);
                    return Err(StorageError::Io.into());
                }
            }
        }

        Some(backup)
    } else {
        for suffix in ["-wal", "-shm"] {
            let sidecar = sidecar_path(target_database, suffix);
            if let Err(error) = fs::remove_file(&sidecar) {
                if error.kind() != std::io::ErrorKind::NotFound {
                    tracing::error!(?error, "could not remove stale database sidecar");
                    let _ = fs::remove_file(&temp_path);
                    return Err(StorageError::Io.into());
                }
            }
        }
        None
    };

    if let Err(error) = fs::rename(&temp_path, target_database) {
        tracing::error!(?error, "could not move database copy into place");
        let _ = fs::remove_file(&temp_path);

        if let Some(backup) = &backup_path {
            if let Err(restore_error) = fs::rename(backup, target_database) {
                tracing::error!(
                    ?restore_error,
                    "could not restore database backup after failed switch"
                );
            }
            for suffix in ["-wal", "-shm"] {
                let backup_sidecar = sidecar_path(backup, suffix);
                if backup_sidecar.exists() {
                    let _ = fs::rename(backup_sidecar, sidecar_path(target_database, suffix));
                }
            }
        }

        return Err(StorageError::Io.into());
    }

    Ok(backup_path)
}

async fn pragma_i64(pool: &SqlitePool, pragma: &str) -> Result<i64, AppError> {
    let row = sqlx::query(&format!("PRAGMA {pragma}"))
        .fetch_one(pool)
        .await?;
    if let Ok(value) = row.try_get::<i64, _>(0) {
        return Ok(value);
    }
    let value: String = row.try_get(0)?;
    value
        .parse()
        .map_err(|_| AppError::internal(format!("invalid {pragma} pragma value")))
}

async fn verify_encrypted_copy(path: &Path, key: &DatabaseKey) -> Result<(), AppError> {
    if !path.is_file() || file_len(path) == 0 {
        return Err(StorageError::CopyFailed.into());
    }

    let pool = connect_encrypted_at(path, key)
        .await
        .map_err(|_| StorageError::CopyFailed)?;

    let integrity: Result<String, _> = sqlx::query_scalar("PRAGMA integrity_check")
        .fetch_one(&pool)
        .await;
    pool.close().await;

    match integrity {
        Ok(value) if value == "ok" => Ok(()),
        _ => Err(StorageError::CopyFailed.into()),
    }
}

fn copy_keystore(location: &DataLocation, target_dir: &Path) -> Result<(), AppError> {
    let source = location.data_dir().join(VAULT_FILE);
    let target = target_dir.join(VAULT_FILE);

    if target.exists() {
        let backup = target.with_file_name(format!(
            "vault.json.backup-{}-{}",
            OffsetDateTime::now_utc().unix_timestamp(),
            Uuid::new_v4()
        ));
        if let Err(error) = fs::rename(&target, &backup) {
            tracing::error!(?error, "could not back up existing vault keystore");
            return Err(StorageError::Io.into());
        }
    }

    if source.is_file() {
        if let Err(error) = fs::copy(&source, &target) {
            tracing::error!(?error, "could not copy vault keystore");
            return Err(StorageError::Io.into());
        }
    }

    Ok(())
}

fn sidecar_path(database_path: &Path, suffix: &str) -> PathBuf {
    let mut value = OsString::from(database_path.as_os_str());
    value.push(suffix);
    PathBuf::from(value)
}

fn display_path(path: &Path) -> String {
    path.to_string_lossy().into_owned()
}

fn file_len(path: &Path) -> u64 {
    fs::metadata(path)
        .map(|metadata| metadata.len())
        .unwrap_or(0)
}

fn modified_at(path: &Path) -> Option<String> {
    let modified = fs::metadata(path).ok()?.modified().ok()?;
    OffsetDateTime::from(modified).format(&Rfc3339).ok()
}

#[cfg(test)]
mod tests {
    use super::*;

    use tempfile::{tempdir, TempDir};

    use crate::infrastructure::database::{
        connect, connect_encrypted, connect_encrypted_at, is_plaintext_database, run,
    };

    const NOW: &str = "2026-01-01T00:00:00Z";

    async fn test_pool() -> (TempDir, SqlitePool, DataLocation) {
        let root = tempdir().expect("temp dir");
        let location =
            DataLocation::resolve(root.path().join("app-data")).expect("resolve location");
        let pool = connect(location.data_dir()).await.expect("connect");
        run(&pool).await.expect("migrations");
        (root, pool, location)
    }

    #[tokio::test]
    async fn reports_database_details() {
        let (_root, pool, location) = test_pool().await;

        sqlx::query(
            "INSERT INTO association (id, name, created_at, updated_at) VALUES (?, ?, ?, ?)",
        )
        .bind(Uuid::new_v4().to_string())
        .bind("Storage Test Association")
        .bind(NOW)
        .bind(NOW)
        .execute(&pool)
        .await
        .expect("insert association");

        let info = info(&pool, &location).await.expect("storage info");

        assert!(info.database_exists);
        assert!(info.database_size_bytes > 0);
        assert_eq!(info.association_count, 1);
        assert_eq!(info.data_directory, display_path(location.data_dir()));
        assert_eq!(info.default_directory, display_path(location.default_dir()));
        assert!(info.migration_count >= 2);
        assert!(info.table_count >= 5);
        assert!(!info.sqlite_version.is_empty());
    }

    #[tokio::test]
    async fn switching_copies_the_database_and_writes_the_pointer() {
        let (root, pool, location) = test_pool().await;
        let target = root.path().join("custom-data");
        fs::create_dir_all(&target).expect("target dir");

        sqlx::query(
            "INSERT INTO association (id, name, created_at, updated_at) VALUES (?, ?, ?, ?)",
        )
        .bind(Uuid::new_v4().to_string())
        .bind("Switch Test Association")
        .bind(NOW)
        .bind(NOW)
        .execute(&pool)
        .await
        .expect("insert association");

        let result = switch_location(&pool, &location, &display_path(&target), None)
            .await
            .expect("switch location");

        assert!(result.restart_required);
        assert!(target.join(DATABASE_FILE).is_file());
        assert!(location.location_file().is_file());

        let copied = connect(&target).await.expect("open copied database");
        let count: i64 = sqlx::query_scalar("SELECT COUNT(*) FROM association")
            .fetch_one(&copied)
            .await
            .expect("association count");
        assert_eq!(count, 1);
    }

    #[tokio::test]
    async fn switching_backs_up_an_existing_target_database() {
        let (root, pool, location) = test_pool().await;
        let target = root.path().join("custom-data");
        fs::create_dir_all(&target).expect("target dir");
        let existing = target.join(DATABASE_FILE);
        fs::write(&existing, b"old database").expect("write existing database");
        let stale_wal = sidecar_path(&existing, "-wal");
        let stale_shm = sidecar_path(&existing, "-shm");
        fs::write(&stale_wal, b"stale wal").expect("write stale wal");
        fs::write(&stale_shm, b"stale shm").expect("write stale shm");

        let result = switch_location(&pool, &location, &display_path(&target), None)
            .await
            .expect("switch location");

        let backup = result.backup_path.expect("backup path");
        assert_eq!(
            fs::read(Path::new(&backup)).expect("read backup"),
            b"old database"
        );
        assert_eq!(
            fs::read(sidecar_path(Path::new(&backup), "-wal")).expect("read backup wal"),
            b"stale wal"
        );
        assert_eq!(
            fs::read(sidecar_path(Path::new(&backup), "-shm")).expect("read backup shm"),
            b"stale shm"
        );
        assert!(
            !stale_wal.exists(),
            "stale WAL must not stay next to new database"
        );
        assert!(
            !stale_shm.exists(),
            "stale SHM must not stay next to new database"
        );
        assert!(existing.is_file());
        assert!(fs::metadata(&existing).expect("target metadata").len() > 0);
    }

    #[tokio::test]
    async fn switching_preserves_encryption_and_the_vault_keystore() {
        let root = tempdir().expect("temp dir");
        let location =
            DataLocation::resolve(root.path().join("app-data")).expect("resolve location");
        let key = [9_u8; 32];
        let pool = connect_encrypted(location.data_dir(), &key)
            .await
            .expect("connect encrypted");
        run(&pool).await.expect("migrations");

        sqlx::query(
            "INSERT INTO association (id, name, created_at, updated_at) VALUES (?, ?, ?, ?)",
        )
        .bind(Uuid::new_v4().to_string())
        .bind("Encrypted Switch Association")
        .bind(NOW)
        .bind(NOW)
        .execute(&pool)
        .await
        .expect("insert association");

        let storage = info(&pool, &location)
            .await
            .expect("encrypted storage info");
        assert_eq!(storage.association_count, 1);
        assert_eq!(storage.journal_mode.to_lowercase(), "wal");

        fs::write(location.data_dir().join(VAULT_FILE), b"keystore-content")
            .expect("write keystore");

        let target = root.path().join("custom-data");
        fs::create_dir_all(&target).expect("target dir");

        switch_location(&pool, &location, &display_path(&target), Some(&key))
            .await
            .expect("switch encrypted location");

        let copied_path = target.join(DATABASE_FILE);
        assert!(!is_plaintext_database(&copied_path));
        assert_eq!(
            fs::read(target.join(VAULT_FILE)).expect("read copied keystore"),
            b"keystore-content"
        );

        let copied = connect_encrypted_at(&copied_path, &key)
            .await
            .expect("open copied encrypted database");
        let count: i64 = sqlx::query_scalar("SELECT COUNT(*) FROM association")
            .fetch_one(&copied)
            .await
            .expect("association count");
        assert_eq!(count, 1);
    }

    #[tokio::test]
    async fn switching_to_the_current_folder_is_a_noop() {
        let (_root, pool, location) = test_pool().await;

        let result = switch_location(&pool, &location, &display_path(location.data_dir()), None)
            .await
            .expect("switch location");

        assert!(!result.restart_required);
        assert!(!location.location_file().exists());
    }
}
