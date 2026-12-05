//! Migration runner.
//!
//! SQLx owns `_sqlx_migrations`; never create a separate `schema_migrations` table.

use sqlx::migrate::MigrateError;
use sqlx::SqlitePool;

/// Applies all pending migrations in `src-tauri/migrations/`.
pub async fn run(pool: &SqlitePool) -> Result<(), MigrateError> {
    sqlx::migrate!("./migrations").run(pool).await
}
