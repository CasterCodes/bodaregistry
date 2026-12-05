//! Encrypted database lifecycle: status, first-run creation, plaintext migration, and unlock.

use std::fs;
use std::io::ErrorKind;
use std::path::{Path, PathBuf};

use rand::{rngs::OsRng, RngCore};
use sqlx::SqlitePool;
use time::OffsetDateTime;
use uuid::Uuid;
use zeroize::Zeroizing;

use crate::errors::AppError;
use crate::features::auth::repository as auth_repository;
use crate::infrastructure::data_location::DataLocation;
use crate::infrastructure::database::connection::hex_encode;
use crate::infrastructure::database::{
    connect_encrypted, connect_encrypted_at, connect_plain, is_plaintext_database, run,
    DatabaseKey, DATABASE_FILE,
};

use super::error::VaultError;
use super::keystore::{keystore_path, Keystore};
use super::model::{
    CreateVaultRequest, ProtectExistingVaultRequest, UnlockVaultRequest, VaultResult, VaultState,
    VaultStatusDto,
};
use super::windows;

pub struct UnlockedVault {
    pub pool: SqlitePool,
    pub key: DatabaseKey,
    pub result: VaultResult,
}

pub fn status(location: &DataLocation, unlocked: bool) -> VaultStatusDto {
    let database_path = location.data_dir().join(DATABASE_FILE);
    let key_path = keystore_path(location.data_dir());

    if !database_path.exists() && key_path.is_file() {
        recover_interrupted_swap(location.data_dir(), &database_path);
    }

    let database_exists = database_path.is_file();
    let keystore_exists = key_path.is_file();

    let mut windows_key_enabled = false;
    let state = if unlocked {
        VaultState::Unlocked
    } else if database_exists && is_plaintext_database(&database_path) {
        // A plaintext database can always be re-protected, even if an old keystore is damaged.
        VaultState::Plaintext
    } else if keystore_exists {
        match Keystore::load(&key_path) {
            Ok(keystore) => {
                windows_key_enabled = keystore.has_windows_key();
                if !database_exists {
                    VaultState::MissingDatabase
                } else {
                    VaultState::Locked
                }
            }
            Err(_) => VaultState::KeystoreInvalid,
        }
    } else if !database_exists {
        VaultState::NeedsSetup
    } else {
        VaultState::MissingKeystore
    };

    VaultStatusDto {
        state,
        database_exists,
        database_path: database_path.to_string_lossy().into_owned(),
        keystore_exists,
        keystore_path: key_path.to_string_lossy().into_owned(),
        windows_key_available: windows::available(),
        windows_key_enabled,
    }
}

pub async fn create(
    location: &DataLocation,
    request: CreateVaultRequest,
) -> Result<UnlockedVault, AppError> {
    let data_dir = location.data_dir();
    let database_path = data_dir.join(DATABASE_FILE);
    let key_path = keystore_path(data_dir);

    if database_path.exists() || key_path.exists() {
        return Err(VaultError::AlreadyInitialized.into());
    }

    let password = Zeroizing::new(request.password);
    super::keystore::validate_password(&password)?;

    let key = random_key();
    let (mut keystore, recovery_key) = Keystore::create(&password, &key)?;
    let mut warning = None;

    if request.remember_on_windows {
        if windows::available() {
            if keystore.enable_windows_key(&key).is_err() {
                warning = Some("VAULT_WINDOWS_KEY_FAILED".to_owned());
            }
        } else {
            warning = Some("VAULT_WINDOWS_UNAVAILABLE".to_owned());
        }
    }

    // Write the envelope first. If the process stops before the database is created, the status is
    // MissingDatabase rather than an encrypted database with no recoverable key.
    keystore.save_atomic(&key_path)?;

    let pool = match connect_encrypted(data_dir, &key).await {
        Ok(pool) => pool,
        Err(error) => {
            tracing::error!(?error, "could not create encrypted database");
            cleanup_database_files(data_dir);
            let _ = fs::remove_file(&key_path);
            return Err(VaultError::Io.into());
        }
    };

    if let Err(error) = initialize_pool(&pool).await {
        tracing::error!(?error, "could not initialize encrypted database");
        pool.close().await;
        cleanup_database_files(data_dir);
        let _ = fs::remove_file(&key_path);
        return Err(error);
    }

    Ok(UnlockedVault {
        pool,
        key,
        result: VaultResult {
            state: VaultState::Unlocked,
            recovery_key: Some(Keystore::recovery_key_display(&recovery_key)),
            windows_key_enabled: keystore.has_windows_key(),
            warning,
        },
    })
}

pub async fn protect_existing(
    location: &DataLocation,
    request: ProtectExistingVaultRequest,
) -> Result<UnlockedVault, AppError> {
    let data_dir = location.data_dir();
    let database_path = data_dir.join(DATABASE_FILE);
    let key_path = keystore_path(data_dir);

    if !database_path.is_file() {
        return Err(VaultError::DatabaseMissing.into());
    }
    if !is_plaintext_database(&database_path) {
        return Err(VaultError::DatabaseAlreadyEncrypted.into());
    }

    let password = Zeroizing::new(request.password);
    super::keystore::validate_password(&password)?;

    let key = random_key();
    let (mut keystore, recovery_key) = Keystore::create(&password, &key)?;
    let mut warning = None;

    if request.remember_on_windows {
        if windows::available() {
            if keystore.enable_windows_key(&key).is_err() {
                warning = Some("VAULT_WINDOWS_KEY_FAILED".to_owned());
            }
        } else {
            warning = Some("VAULT_WINDOWS_UNAVAILABLE".to_owned());
        }
    }

    let old_keystore = match fs::read(&key_path) {
        Ok(contents) => Some(contents),
        Err(error) if error.kind() == ErrorKind::NotFound => None,
        Err(error) => {
            tracing::error!(?error, path = %key_path.display(), "could not read existing keystore");
            return Err(VaultError::Io.into());
        }
    };
    let temp_path = data_dir.join(format!(".boda-registry-encrypted-{}.db", Uuid::new_v4()));
    let plaintext_backup = data_dir.join(format!(
        "{DATABASE_FILE}.plaintext-backup-{}-{}",
        OffsetDateTime::now_utc().unix_timestamp(),
        Uuid::new_v4()
    ));

    if let Err(error) = export_plaintext_database(&database_path, &temp_path, &key).await {
        let _ = fs::remove_file(&temp_path);
        tracing::error!(?error, "plaintext database export failed");
        return Err(VaultError::MigrationFailed.into());
    }

    if let Err(error) = validate_encrypted_database(&temp_path, &key).await {
        let _ = fs::remove_file(&temp_path);
        tracing::error!(?error, "encrypted database validation failed");
        return Err(VaultError::MigrationFailed.into());
    }

    if let Err(error) = keystore.save_atomic(&key_path) {
        let _ = fs::remove_file(&temp_path);
        restore_keystore(&key_path, &old_keystore);
        return Err(error.into());
    }

    if let Err(error) = fs::rename(&database_path, &plaintext_backup) {
        let _ = fs::remove_file(&temp_path);
        restore_keystore(&key_path, &old_keystore);
        tracing::error!(?error, "could not move plaintext database aside");
        return Err(VaultError::Io.into());
    }

    if let Err(error) = fs::rename(&temp_path, &database_path) {
        let _ = fs::rename(&plaintext_backup, &database_path);
        let _ = fs::remove_file(&temp_path);
        restore_keystore(&key_path, &old_keystore);
        tracing::error!(?error, "could not install encrypted database");
        return Err(VaultError::Io.into());
    }

    remove_sidecars(&database_path);

    let pool = match connect_encrypted(data_dir, &key).await {
        Ok(pool) => pool,
        Err(error) => {
            tracing::error!(
                ?error,
                "could not reopen encrypted database after migration"
            );
            restore_plaintext_database(&database_path, &plaintext_backup);
            restore_keystore(&key_path, &old_keystore);
            return Err(VaultError::MigrationFailed.into());
        }
    };

    if let Err(error) = initialize_pool(&pool).await {
        tracing::error!(?error, "could not initialize migrated encrypted database");
        pool.close().await;
        restore_plaintext_database(&database_path, &plaintext_backup);
        restore_keystore(&key_path, &old_keystore);
        return Err(error);
    }

    if let Err(error) = fs::remove_file(&plaintext_backup) {
        if error.kind() != ErrorKind::NotFound {
            tracing::warn!(
                ?error,
                path = %plaintext_backup.display(),
                "plaintext database backup could not be removed"
            );
            warning = Some("VAULT_PLAINTEXT_BACKUP_REMAINS".to_owned());
        }
    }

    Ok(UnlockedVault {
        pool,
        key,
        result: VaultResult {
            state: VaultState::Unlocked,
            recovery_key: Some(Keystore::recovery_key_display(&recovery_key)),
            windows_key_enabled: keystore.has_windows_key(),
            warning,
        },
    })
}

pub async fn unlock(
    location: &DataLocation,
    request: UnlockVaultRequest,
) -> Result<UnlockedVault, AppError> {
    let data_dir = location.data_dir();
    let database_path = data_dir.join(DATABASE_FILE);
    let key_path = keystore_path(data_dir);

    if !database_path.is_file() {
        return Err(VaultError::DatabaseMissing.into());
    }
    if is_plaintext_database(&database_path) {
        return Err(VaultError::DatabaseAlreadyEncrypted.into());
    }

    let mut keystore = Keystore::load(&key_path)?;

    let key = if request.use_windows {
        keystore.unwrap_with_windows()?
    } else if let Some(password) = request.password.filter(|value| !value.is_empty()) {
        let password = Zeroizing::new(password);
        let keystore_for_task = keystore.clone();
        tokio::task::spawn_blocking(move || keystore_for_task.unwrap_with_password(&password))
            .await
            .map_err(|error| AppError::internal(format!("vault unlock task: {error}")))?
            .map_err(AppError::from)?
    } else if let Some(recovery_key) = request.recovery_key.filter(|value| !value.is_empty()) {
        let recovery_key = Zeroizing::new(recovery_key);
        let keystore_for_task = keystore.clone();
        tokio::task::spawn_blocking(move || keystore_for_task.unwrap_with_recovery(&recovery_key))
            .await
            .map_err(|error| AppError::internal(format!("vault recovery task: {error}")))?
            .map_err(AppError::from)?
    } else {
        return Err(VaultError::InvalidKey.into());
    };

    let pool = match connect_encrypted(data_dir, &key).await {
        Ok(pool) => pool,
        Err(error) => {
            tracing::warn!(
                ?error,
                "could not open encrypted database with recovered key"
            );
            return Err(VaultError::InvalidKey.into());
        }
    };

    verify_encrypted_database(&pool).await?;
    initialize_pool(&pool).await?;

    let mut warning = None;
    if request.remember_on_windows && !keystore.has_windows_key() {
        match keystore.enable_windows_key(&key) {
            Ok(()) => {
                if let Err(error) = keystore.save_atomic(&key_path) {
                    tracing::warn!(?error, "could not persist Windows key convenience");
                    warning = Some("VAULT_WINDOWS_KEY_FAILED".to_owned());
                }
            }
            Err(_) => warning = Some("VAULT_WINDOWS_KEY_FAILED".to_owned()),
        }
    }

    Ok(UnlockedVault {
        pool,
        key,
        result: VaultResult {
            state: VaultState::Unlocked,
            recovery_key: None,
            windows_key_enabled: keystore.has_windows_key(),
            warning,
        },
    })
}

pub async fn verify_encrypted_database(pool: &SqlitePool) -> Result<(), AppError> {
    let integrity: String = sqlx::query_scalar("PRAGMA integrity_check")
        .fetch_one(pool)
        .await
        .map_err(|error| {
            tracing::warn!(?error, "encrypted database integrity check failed");
            VaultError::InvalidKey
        })?;

    if integrity != "ok" {
        return Err(VaultError::InvalidKey.into());
    }

    let _: i64 = sqlx::query_scalar("SELECT COUNT(*) FROM sqlite_master")
        .fetch_one(pool)
        .await
        .map_err(|error| {
            tracing::warn!(?error, "encrypted database schema check failed");
            VaultError::InvalidKey
        })?;

    Ok(())
}

async fn initialize_pool(pool: &SqlitePool) -> Result<(), AppError> {
    run(pool)
        .await
        .map_err(|error| AppError::internal(format!("database migration: {error}")))?;
    auth_repository::sync_permissions(pool).await?;
    auth_repository::sync_builtin_roles(pool).await?;
    Ok(())
}

async fn export_plaintext_database(
    database_path: &Path,
    target_path: &Path,
    key: &DatabaseKey,
) -> Result<(), AppError> {
    let _ = fs::remove_file(target_path);
    let plain = connect_plain(database_path.parent().unwrap_or_else(|| Path::new("."))).await?;

    let _ = sqlx::query("PRAGMA wal_checkpoint(TRUNCATE)")
        .fetch_all(&plain)
        .await;

    // ATTACH is scoped to one connection. Keep every step on the same checked-out connection.
    let mut connection = plain.acquire().await.map_err(|error| {
        tracing::error!(?error, "could not acquire source database connection");
        VaultError::MigrationFailed
    })?;

    let key_literal = format!("x'{}'", hex_encode(key));
    let attach = sqlx::query("ATTACH DATABASE ? AS encrypted KEY ?")
        .bind(target_path.to_string_lossy().into_owned())
        .bind(key_literal)
        .execute(&mut *connection)
        .await;

    if let Err(error) = attach {
        drop(connection);
        plain.close().await;
        tracing::error!(?error, "could not attach encrypted target database");
        return Err(VaultError::MigrationFailed.into());
    }

    let export = sqlx::query("SELECT sqlcipher_export('encrypted')")
        .fetch_all(&mut *connection)
        .await;
    if let Err(error) = export {
        let _ = sqlx::query("DETACH DATABASE encrypted")
            .execute(&mut *connection)
            .await;
        drop(connection);
        plain.close().await;
        tracing::error!(?error, "sqlcipher_export failed");
        return Err(VaultError::MigrationFailed.into());
    }

    let _ = sqlx::query("DETACH DATABASE encrypted")
        .execute(&mut *connection)
        .await;
    drop(connection);
    plain.close().await;
    Ok(())
}

async fn validate_encrypted_database(path: &Path, key: &DatabaseKey) -> Result<(), AppError> {
    let pool = connect_encrypted_at(path, key).await.map_err(|error| {
        tracing::error!(?error, "could not open exported encrypted database");
        VaultError::MigrationFailed
    })?;

    verify_encrypted_database(&pool).await?;
    initialize_pool(&pool).await?;
    let _ = sqlx::query("PRAGMA wal_checkpoint(TRUNCATE)")
        .fetch_all(&pool)
        .await;
    pool.close().await;
    remove_sidecars(path);
    Ok(())
}

/// A crash between the two migration renames can leave only the plaintext backup. Restore it so
/// the data is never stranded while the app reports a missing database.
fn recover_interrupted_swap(data_dir: &Path, database_path: &Path) {
    let prefix = format!("{DATABASE_FILE}.plaintext-backup-");
    let Ok(entries) = fs::read_dir(data_dir) else {
        return;
    };
    let mut backups: Vec<PathBuf> = entries
        .filter_map(Result::ok)
        .filter(|entry| {
            entry
                .file_name()
                .to_string_lossy()
                .starts_with(prefix.as_str())
        })
        .map(|entry| entry.path())
        .collect();

    backups.sort();
    let Some(backup) = backups.pop() else {
        return;
    };

    match fs::rename(&backup, database_path) {
        Ok(()) => tracing::warn!(
            path = %backup.display(),
            "restored plaintext database after an interrupted encryption swap"
        ),
        Err(error) => tracing::error!(
            ?error,
            path = %backup.display(),
            "could not restore plaintext database after an interrupted swap"
        ),
    }
}

fn random_key() -> DatabaseKey {
    let mut key = [0_u8; 32];
    OsRng.fill_bytes(&mut key);
    key
}

fn restore_keystore(path: &Path, contents: &Option<Vec<u8>>) {
    match contents {
        Some(contents) => {
            if let Err(error) = fs::write(path, contents) {
                tracing::error!(?error, "could not restore previous vault keystore");
            }
        }
        None => {
            let _ = fs::remove_file(path);
        }
    }
}

fn restore_plaintext_database(database_path: &Path, backup_path: &Path) {
    let _ = fs::remove_file(database_path);
    remove_sidecars(database_path);
    if let Err(error) = fs::rename(backup_path, database_path) {
        tracing::error!(
            ?error,
            "could not restore plaintext database after failed migration"
        );
    }
}

fn cleanup_database_files(data_dir: &Path) {
    let path = data_dir.join(DATABASE_FILE);
    let _ = fs::remove_file(&path);
    remove_sidecars(&path);
}

fn remove_sidecars(database_path: &Path) {
    let _ = fs::remove_file(sidecar_path(database_path, "-wal"));
    let _ = fs::remove_file(sidecar_path(database_path, "-shm"));
}

fn sidecar_path(path: &Path, suffix: &str) -> PathBuf {
    let mut value = std::ffi::OsString::from(path.as_os_str());
    value.push(suffix);
    PathBuf::from(value)
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::infrastructure::database::{connect_plain, is_plaintext_database, run};
    use tempfile::tempdir;

    const PASSWORD: &str = "correct horse battery staple";

    #[tokio::test]
    async fn protects_plaintext_data_and_unlocks_with_both_secrets() {
        let root = tempdir().expect("temp dir");
        let location =
            DataLocation::resolve(root.path().join("app-data")).expect("resolve location");
        let database_path = location.data_dir().join(DATABASE_FILE);

        let plain = connect_plain(location.data_dir())
            .await
            .expect("connect plain");
        run(&plain).await.expect("migrations");
        sqlx::query(
            "INSERT INTO association (id, name, created_at, updated_at) VALUES (?, ?, ?, ?)",
        )
        .bind(Uuid::new_v4().to_string())
        .bind("Vault Test Association")
        .bind("2026-01-01T00:00:00Z")
        .bind("2026-01-01T00:00:00Z")
        .execute(&plain)
        .await
        .expect("insert association");
        plain.close().await;
        assert!(is_plaintext_database(&database_path));

        let protected = protect_existing(
            &location,
            ProtectExistingVaultRequest {
                password: PASSWORD.to_owned(),
                remember_on_windows: false,
            },
        )
        .await
        .expect("protect existing");
        let recovery_key = protected
            .result
            .recovery_key
            .clone()
            .expect("recovery key shown once");
        let count: i64 = sqlx::query_scalar("SELECT COUNT(*) FROM association")
            .fetch_one(&protected.pool)
            .await
            .expect("association count after migration");
        assert_eq!(count, 1);
        protected.pool.close().await;

        assert!(!is_plaintext_database(&database_path));
        assert!(keystore_path(location.data_dir()).is_file());
        let backup_left = fs::read_dir(location.data_dir())
            .expect("read data dir")
            .filter_map(Result::ok)
            .any(|entry| {
                entry
                    .file_name()
                    .to_string_lossy()
                    .contains("plaintext-backup")
            });
        assert!(!backup_left, "plaintext backup must be removed");
        assert_eq!(status(&location, false).state, VaultState::Locked);

        let by_password = unlock(
            &location,
            UnlockVaultRequest {
                password: Some(PASSWORD.to_owned()),
                recovery_key: None,
                use_windows: false,
                remember_on_windows: false,
            },
        )
        .await
        .expect("unlock with password");
        let count: i64 = sqlx::query_scalar("SELECT COUNT(*) FROM association")
            .fetch_one(&by_password.pool)
            .await
            .expect("association count after password unlock");
        assert_eq!(count, 1);
        by_password.pool.close().await;

        let by_recovery = unlock(
            &location,
            UnlockVaultRequest {
                password: None,
                recovery_key: Some(recovery_key),
                use_windows: false,
                remember_on_windows: false,
            },
        )
        .await
        .expect("unlock with recovery key");
        let count: i64 = sqlx::query_scalar("SELECT COUNT(*) FROM association")
            .fetch_one(&by_recovery.pool)
            .await
            .expect("association count after recovery unlock");
        assert_eq!(count, 1);
    }

    #[tokio::test]
    async fn restores_plaintext_backup_after_interrupted_swap() {
        let root = tempdir().expect("temp dir");
        let location =
            DataLocation::resolve(root.path().join("app-data")).expect("resolve location");
        let database_path = location.data_dir().join(DATABASE_FILE);
        let backup_path = location
            .data_dir()
            .join(format!("{DATABASE_FILE}.plaintext-backup-test"));

        let plain = connect_plain(location.data_dir())
            .await
            .expect("connect plain");
        run(&plain).await.expect("migrations");
        plain.close().await;

        fs::write(keystore_path(location.data_dir()), b"{}").expect("write keystore marker");
        fs::rename(&database_path, &backup_path).expect("move database aside");

        let state = status(&location, false);

        assert_eq!(state.state, VaultState::Plaintext);
        assert!(database_path.is_file());
        assert!(!backup_path.exists());
    }

    #[tokio::test]
    async fn creates_a_new_encrypted_database() {
        let root = tempdir().expect("temp dir");
        let location =
            DataLocation::resolve(root.path().join("app-data")).expect("resolve location");

        let created = create(
            &location,
            CreateVaultRequest {
                password: PASSWORD.to_owned(),
                remember_on_windows: false,
            },
        )
        .await
        .expect("create vault");
        assert!(created.result.recovery_key.is_some());
        created.pool.close().await;

        assert!(!is_plaintext_database(
            &location.data_dir().join(DATABASE_FILE)
        ));
        assert_eq!(status(&location, false).state, VaultState::Locked);
    }
}
