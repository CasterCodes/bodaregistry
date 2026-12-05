//! SQL for association profile data.

use sqlx::{SqliteConnection, SqlitePool};

use super::model::Association;

pub async fn insert(
    conn: &mut SqliteConnection,
    id: &str,
    name: &str,
    county: Option<&str>,
    sub_county: Option<&str>,
    phone: Option<&str>,
    office_location: Option<&str>,
    org_type: &str,
    now: &str,
) -> Result<(), sqlx::Error> {
    sqlx::query(
        "INSERT INTO association
           (id, name, county, sub_county, phone, office_location, org_type, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)",
    )
    .bind(id)
    .bind(name)
    .bind(county)
    .bind(sub_county)
    .bind(phone)
    .bind(office_location)
    .bind(org_type)
    .bind(now)
    .bind(now)
    .execute(conn)
    .await?;

    Ok(())
}

pub async fn get_by_id(pool: &SqlitePool, id: &str) -> Result<Option<Association>, sqlx::Error> {
    sqlx::query_as::<_, Association>(
        "SELECT id, name, county, sub_county, phone, office_location, org_type, created_at, updated_at
         FROM association WHERE id = ?",
    )
    .bind(id)
    .fetch_optional(pool)
    .await
}

pub async fn exists(pool: &SqlitePool) -> Result<bool, sqlx::Error> {
    let found: Option<i64> = sqlx::query_scalar("SELECT 1 FROM association LIMIT 1")
        .fetch_optional(pool)
        .await?;
    Ok(found.is_some())
}
