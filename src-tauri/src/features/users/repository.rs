//! SQL for account administration and role assignment.

use sqlx::{SqliteConnection, SqlitePool};

use crate::features::auth::repository as auth_repository;

use super::model::{UserRoleRow, UserRow};

pub async fn list_users(pool: &SqlitePool) -> Result<Vec<UserRow>, sqlx::Error> {
    sqlx::query_as::<_, UserRow>(
        "SELECT id, username, display_name, status, must_change_password,
                last_login_at, created_at, updated_at
         FROM app_user
         ORDER BY display_name COLLATE NOCASE, username COLLATE NOCASE",
    )
    .fetch_all(pool)
    .await
}

pub async fn find_user(pool: &SqlitePool, id: &str) -> Result<Option<UserRow>, sqlx::Error> {
    sqlx::query_as::<_, UserRow>(
        "SELECT id, username, display_name, status, must_change_password,
                last_login_at, created_at, updated_at
         FROM app_user WHERE id = ?",
    )
    .bind(id)
    .fetch_optional(pool)
    .await
}

pub async fn username_exists(pool: &SqlitePool, username: &str) -> Result<bool, sqlx::Error> {
    let found: Option<i64> = sqlx::query_scalar("SELECT 1 FROM app_user WHERE username = ?")
        .bind(username)
        .fetch_optional(pool)
        .await?;
    Ok(found.is_some())
}

pub async fn insert_user(
    conn: &mut SqliteConnection,
    id: &str,
    username: &str,
    password_hash: &str,
    display_name: &str,
    now: &str,
) -> Result<(), sqlx::Error> {
    auth_repository::insert_user(conn, id, username, password_hash, display_name, now).await
}

pub async fn update_user(
    pool: &SqlitePool,
    id: &str,
    display_name: &str,
    status: &str,
    now: &str,
) -> Result<(), sqlx::Error> {
    sqlx::query("UPDATE app_user SET display_name = ?, status = ?, updated_at = ? WHERE id = ?")
        .bind(display_name)
        .bind(status)
        .bind(now)
        .bind(id)
        .execute(pool)
        .await?;
    Ok(())
}

pub async fn roles_for_user(
    pool: &SqlitePool,
    user_id: &str,
    association_id: &str,
) -> Result<Vec<UserRoleRow>, sqlx::Error> {
    sqlx::query_as::<_, UserRoleRow>(
        "SELECT ur.id, ur.role_id, r.code AS role_code, r.name AS role_name,
                ur.association_id, ur.stage_id, s.name AS stage_name
         FROM user_role ur
         JOIN role r ON r.id = ur.role_id
         LEFT JOIN stage s ON s.id = ur.stage_id
         WHERE ur.user_id = ? AND ur.association_id = ?
         ORDER BY r.name COLLATE NOCASE",
    )
    .bind(user_id)
    .bind(association_id)
    .fetch_all(pool)
    .await
}

pub async fn roles_exist(
    conn: &mut SqliteConnection,
    role_ids: &[String],
) -> Result<bool, sqlx::Error> {
    for role_id in role_ids {
        let found: Option<i64> = sqlx::query_scalar("SELECT 1 FROM role WHERE id = ?")
            .bind(role_id)
            .fetch_optional(&mut *conn)
            .await?;
        if found.is_none() {
            return Ok(false);
        }
    }
    Ok(true)
}

pub async fn replace_association_roles(
    conn: &mut SqliteConnection,
    user_id: &str,
    association_id: &str,
    role_ids: &[String],
    now: &str,
) -> Result<(), sqlx::Error> {
    sqlx::query(
        "DELETE FROM user_role
         WHERE user_id = ? AND association_id = ? AND stage_id IS NULL",
    )
    .bind(user_id)
    .bind(association_id)
    .execute(&mut *conn)
    .await?;

    for role_id in role_ids {
        sqlx::query(
            "INSERT INTO user_role
               (id, user_id, role_id, association_id, stage_id, created_at)
             VALUES (?, ?, ?, ?, NULL, ?)",
        )
        .bind(uuid::Uuid::new_v4().to_string())
        .bind(user_id)
        .bind(role_id)
        .bind(association_id)
        .bind(now)
        .execute(&mut *conn)
        .await?;
    }
    Ok(())
}
