//! SQLite connection, migrations, and seed data.
//!
//! This is infrastructure, not a business domain. Phase 2 implements these modules. Migrations
//! remain centralized in `src-tauri/migrations/` because SQLx requires one ordered directory.

#![allow(dead_code)] // dev seed helpers arrive later

pub(crate) mod connection;
pub(crate) mod migrations;
pub(crate) mod seed;

#[cfg(test)]
pub(crate) use connection::connect;
pub(crate) use connection::{
    connect_encrypted, connect_encrypted_at, connect_plain, is_plaintext_database, DatabaseKey,
    DATABASE_FILE,
};
pub(crate) use migrations::run;

#[cfg(test)]
mod tests {
    use sqlx::SqlitePool;
    use tempfile::{tempdir, TempDir};
    use uuid::Uuid;

    use super::{connect, run};
    use crate::features::auth::authorization::Permission;
    use crate::features::auth::repository::{sync_builtin_roles, sync_permissions};

    const NOW: &str = "2026-01-01T00:00:00Z";

    async fn test_pool() -> (TempDir, SqlitePool) {
        let dir = tempdir().expect("temp dir");
        let pool = connect(dir.path()).await.expect("connect");
        run(&pool).await.expect("migrations");
        sync_permissions(&pool).await.expect("permission seed");
        sync_builtin_roles(&pool).await.expect("role seed");
        (dir, pool)
    }

    #[tokio::test]
    async fn migrations_create_foundation_tables_and_pragmas() {
        let (_dir, pool) = test_pool().await;

        let expected = [
            "association",
            "app_user",
            "role",
            "permission",
            "user_role",
            "role_permission",
            "settings",
            "audit_log",
            "stage",
        ];
        for table in expected {
            let found: Option<i64> =
                sqlx::query_scalar("SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = ?")
                    .bind(table)
                    .fetch_optional(&pool)
                    .await
                    .expect("table lookup");
            assert_eq!(found, Some(1), "missing table {table}");
        }

        let foreign_keys: i64 = sqlx::query_scalar("PRAGMA foreign_keys")
            .fetch_one(&pool)
            .await
            .expect("foreign_keys pragma");
        assert_eq!(foreign_keys, 1);

        let journal_mode: String = sqlx::query_scalar("PRAGMA journal_mode")
            .fetch_one(&pool)
            .await
            .expect("journal_mode pragma");
        assert_eq!(journal_mode.to_lowercase(), "wal");
    }

    #[tokio::test]
    async fn permission_seed_is_idempotent() {
        let (_dir, pool) = test_pool().await;

        let count: i64 = sqlx::query_scalar("SELECT COUNT(*) FROM permission")
            .fetch_one(&pool)
            .await
            .expect("permission count");
        assert_eq!(count as usize, Permission::ALL.len());

        let inserted = sync_permissions(&pool).await.expect("second seed");
        assert_eq!(inserted, 0, "existing permissions must not be duplicated");
    }

    #[tokio::test]
    async fn builtin_roles_are_seeded_with_expected_permissions() {
        let (_dir, pool) = test_pool().await;

        let roles: Vec<(String, i64)> = sqlx::query_as(
            "SELECT r.code, COUNT(rp.permission_id)
             FROM role r
             LEFT JOIN role_permission rp ON rp.role_id = r.id
             WHERE r.is_builtin = 1
             GROUP BY r.id
             ORDER BY r.code",
        )
        .fetch_all(&pool)
        .await
        .expect("builtin roles");

        let codes: Vec<&str> = roles.iter().map(|(code, _)| code.as_str()).collect();
        for expected in [
            "admin",
            "chairperson",
            "secretary",
            "treasurer",
            "stage-chairperson",
            "discipline-officer",
            "welfare-officer",
            "auditor",
        ] {
            assert!(
                codes.contains(&expected),
                "missing built-in role {expected}"
            );
        }
        assert!(roles.iter().all(|(_, count)| *count > 0));

        let auditor_can_export: i64 = sqlx::query_scalar(
            "SELECT COUNT(*)
             FROM role r
             JOIN role_permission rp ON rp.role_id = r.id
             JOIN permission p ON p.id = rp.permission_id
             WHERE r.code = 'auditor' AND p.code = 'report:export'",
        )
        .fetch_one(&pool)
        .await
        .expect("auditor export permission");
        assert_eq!(auditor_can_export, 1);

        let auditor_can_create_rider: i64 = sqlx::query_scalar(
            "SELECT COUNT(*)
             FROM role r
             JOIN role_permission rp ON rp.role_id = r.id
             JOIN permission p ON p.id = rp.permission_id
             WHERE r.code = 'auditor' AND p.code = 'rider:create'",
        )
        .fetch_one(&pool)
        .await
        .expect("auditor rider permission");
        assert_eq!(auditor_can_create_rider, 0);
    }

    #[tokio::test]
    async fn builtin_admin_role_has_every_permission() {
        let (_dir, pool) = test_pool().await;

        let role_permissions: i64 = sqlx::query_scalar(
            "SELECT COUNT(*)
             FROM role_permission rp
             JOIN role r ON r.id = rp.role_id
             WHERE r.code = 'admin'",
        )
        .fetch_one(&pool)
        .await
        .expect("admin permissions");

        assert_eq!(role_permissions as usize, Permission::ALL.len());
    }

    #[tokio::test]
    async fn settings_round_trip_and_transaction_rollback() {
        let (_dir, pool) = test_pool().await;
        let association_id = Uuid::new_v4().to_string();

        sqlx::query(
            "INSERT INTO association (id, name, created_at, updated_at) VALUES (?, ?, ?, ?)",
        )
        .bind(&association_id)
        .bind("Test Association")
        .bind(NOW)
        .bind(NOW)
        .execute(&pool)
        .await
        .expect("insert association");

        sqlx::query(
            "INSERT INTO settings (association_id, rules_json, backup_prefs_json, updated_at)
             VALUES (?, ?, ?, ?)",
        )
        .bind(&association_id)
        .bind(r#"{"welfare":true}"#)
        .bind(r#"{"auto":false}"#)
        .bind(NOW)
        .execute(&pool)
        .await
        .expect("insert settings");

        let rules: String =
            sqlx::query_scalar("SELECT rules_json FROM settings WHERE association_id = ?")
                .bind(&association_id)
                .fetch_one(&pool)
                .await
                .expect("read settings");
        assert_eq!(rules, r#"{"welfare":true}"#);

        let mut tx = pool.begin().await.expect("begin");
        sqlx::query(
            "INSERT INTO association (id, name, created_at, updated_at) VALUES (?, ?, ?, ?)",
        )
        .bind(Uuid::new_v4().to_string())
        .bind("Rolled Back")
        .bind(NOW)
        .bind(NOW)
        .execute(&mut *tx)
        .await
        .expect("insert in tx");
        tx.rollback().await.expect("rollback");

        let count: i64 = sqlx::query_scalar("SELECT COUNT(*) FROM association")
            .fetch_one(&pool)
            .await
            .expect("association count");
        assert_eq!(count, 1, "rolled back association must not persist");
    }

    #[tokio::test]
    async fn foreign_keys_reject_orphan_rows() {
        let (_dir, pool) = test_pool().await;

        let result = sqlx::query("INSERT INTO settings (association_id, updated_at) VALUES (?, ?)")
            .bind(Uuid::new_v4().to_string())
            .bind(NOW)
            .execute(&pool)
            .await;

        assert!(result.is_err(), "orphan settings row must violate the FK");
    }
}
