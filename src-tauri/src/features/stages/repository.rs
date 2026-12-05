//! SQL for stage records.

use sqlx::{SqliteConnection, SqlitePool};

use super::model::StageRecord;

pub async fn insert(
    conn: &mut SqliteConnection,
    id: &str,
    association_id: &str,
    name: &str,
    now: &str,
) -> Result<(), sqlx::Error> {
    sqlx::query(
        "INSERT INTO stage (id, association_id, name, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?)",
    )
    .bind(id)
    .bind(association_id)
    .bind(name)
    .bind(now)
    .bind(now)
    .execute(conn)
    .await?;

    Ok(())
}

pub async fn list_for_association(
    pool: &SqlitePool,
    association_id: &str,
) -> Result<Vec<StageRecord>, sqlx::Error> {
    sqlx::query_as::<_, StageRecord>(
        "SELECT id, association_id, name, created_at, updated_at
         FROM stage
         WHERE association_id = ? AND archived_at IS NULL
         ORDER BY name COLLATE NOCASE",
    )
    .bind(association_id)
    .fetch_all(pool)
    .await
}
