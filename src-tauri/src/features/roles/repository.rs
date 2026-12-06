//! SQL for roles and role permissions.

use std::collections::BTreeMap;

use sqlx::{SqliteConnection, SqlitePool};

use super::model::RoleRow;

const ROLE_SELECT: &str = "SELECT r.id, r.code, r.name, r.description, r.is_builtin,
        r.created_at, r.updated_at,
        (SELECT COUNT(*) FROM user_role ur WHERE ur.role_id = r.id) AS user_count
     FROM role r";

pub async fn list_roles(pool: &SqlitePool) -> Result<Vec<RoleRow>, sqlx::Error> {
    sqlx::query_as::<_, RoleRow>(&format!(
        "{ROLE_SELECT} ORDER BY r.is_builtin DESC, r.name COLLATE NOCASE"
    ))
    .fetch_all(pool)
    .await
}

pub async fn get_role(pool: &SqlitePool, id: &str) -> Result<Option<RoleRow>, sqlx::Error> {
    sqlx::query_as::<_, RoleRow>(&format!("{ROLE_SELECT} WHERE r.id = ?"))
        .bind(id)
        .fetch_optional(pool)
        .await
}

pub async fn role_permissions(
    pool: &SqlitePool,
) -> Result<BTreeMap<String, Vec<String>>, sqlx::Error> {
    let rows: Vec<(String, String)> = sqlx::query_as(
        "SELECT rp.role_id, p.code
         FROM role_permission rp
         JOIN permission p ON p.id = rp.permission_id
         ORDER BY p.code",
    )
    .fetch_all(pool)
    .await?;

    let mut grouped: BTreeMap<String, Vec<String>> = BTreeMap::new();
    for (role_id, code) in rows {
        grouped.entry(role_id).or_default().push(code);
    }
    Ok(grouped)
}

pub async fn role_code_exists(
    conn: &mut SqliteConnection,
    code: &str,
) -> Result<bool, sqlx::Error> {
    let found: Option<i64> = sqlx::query_scalar("SELECT 1 FROM role WHERE code = ?")
        .bind(code)
        .fetch_optional(&mut *conn)
        .await?;
    Ok(found.is_some())
}

pub async fn insert_role(
    conn: &mut SqliteConnection,
    id: &str,
    code: &str,
    name: &str,
    description: Option<&str>,
    now: &str,
) -> Result<(), sqlx::Error> {
    sqlx::query(
        "INSERT INTO role (id, code, name, description, is_builtin, created_at, updated_at)
         VALUES (?, ?, ?, ?, 0, ?, ?)",
    )
    .bind(id)
    .bind(code)
    .bind(name)
    .bind(description)
    .bind(now)
    .bind(now)
    .execute(&mut *conn)
    .await?;
    Ok(())
}

pub async fn replace_permissions(
    conn: &mut SqliteConnection,
    role_id: &str,
    permissions: &[String],
) -> Result<(), sqlx::Error> {
    sqlx::query("DELETE FROM role_permission WHERE role_id = ?")
        .bind(role_id)
        .execute(&mut *conn)
        .await?;

    for permission in permissions {
        sqlx::query(
            "INSERT INTO role_permission (role_id, permission_id)
             SELECT ?, id FROM permission WHERE code = ?",
        )
        .bind(role_id)
        .bind(permission)
        .execute(&mut *conn)
        .await?;
    }
    Ok(())
}

pub async fn update_role(
    conn: &mut SqliteConnection,
    id: &str,
    name: &str,
    description: Option<&str>,
    now: &str,
) -> Result<(), sqlx::Error> {
    sqlx::query("UPDATE role SET name = ?, description = ?, updated_at = ? WHERE id = ?")
        .bind(name)
        .bind(description)
        .bind(now)
        .bind(id)
        .execute(&mut *conn)
        .await?;
    Ok(())
}

pub async fn delete_role(pool: &SqlitePool, id: &str) -> Result<(), sqlx::Error> {
    sqlx::query("DELETE FROM role WHERE id = ?")
        .bind(id)
        .execute(pool)
        .await?;
    Ok(())
}
