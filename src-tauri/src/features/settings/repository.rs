//! SQL for association settings JSON blobs.

use sqlx::{SqliteConnection, SqlitePool};

pub async fn upsert(
    conn: &mut SqliteConnection,
    association_id: &str,
    rules_json: &str,
    backup_prefs_json: &str,
    now: &str,
) -> Result<(), sqlx::Error> {
    sqlx::query(
        "INSERT INTO settings (association_id, rules_json, backup_prefs_json, updated_at)
         VALUES (?, ?, ?, ?)
         ON CONFLICT(association_id) DO UPDATE SET
           rules_json = excluded.rules_json,
           backup_prefs_json = excluded.backup_prefs_json,
           updated_at = excluded.updated_at",
    )
    .bind(association_id)
    .bind(rules_json)
    .bind(backup_prefs_json)
    .bind(now)
    .execute(conn)
    .await?;

    Ok(())
}

pub async fn get_raw(
    pool: &SqlitePool,
    association_id: &str,
) -> Result<Option<(Option<String>, Option<String>)>, sqlx::Error> {
    sqlx::query_as("SELECT rules_json, backup_prefs_json FROM settings WHERE association_id = ?")
        .bind(association_id)
        .fetch_optional(pool)
        .await
}
