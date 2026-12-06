//! SQL for account lookup, roles, permissions, and sessions.

use std::collections::{BTreeMap, HashSet};

use sqlx::{SqliteConnection, SqlitePool};
use uuid::Uuid;

use crate::shared::time::now_rfc3339;

use super::authorization::{AssociationAccess, Permission};
use super::builtin_roles::BUILTIN_ROLES;
use super::model::UserRecord;

pub const ADMIN_ROLE_CODE: &str = "admin";

/// Synchronizes the code-defined permission catalog into the `permission` table.
///
/// Idempotent: existing codes are left untouched, missing codes are inserted. Returns the number of
/// newly inserted permissions.
pub async fn sync_permissions(pool: &SqlitePool) -> Result<u64, sqlx::Error> {
    let mut tx = pool.begin().await?;
    let mut inserted = 0_u64;

    for permission in Permission::ALL {
        let result = sqlx::query(
            "INSERT OR IGNORE INTO permission (id, code, description) VALUES (?, ?, ?)",
        )
        .bind(Uuid::new_v4().to_string())
        .bind(permission.as_str())
        .bind(permission.as_str())
        .execute(&mut *tx)
        .await?;

        inserted += result.rows_affected();
    }

    tx.commit().await?;
    Ok(inserted)
}

/// Ensures the built-in administrator and default official roles exist.
///
/// The roles are global; `user_role` scopes them to an association and optional stage.
pub async fn sync_builtin_roles(pool: &SqlitePool) -> Result<(), sqlx::Error> {
    let mut tx = pool.begin().await?;
    ensure_admin_role(&mut *tx).await?;
    for role in BUILTIN_ROLES {
        sync_role(
            &mut *tx,
            role.code,
            role.name,
            role.description,
            role.permissions,
        )
        .await?;
    }
    tx.commit().await
}

pub async fn ensure_admin_role(conn: &mut SqliteConnection) -> Result<String, sqlx::Error> {
    sync_role(
        conn,
        ADMIN_ROLE_CODE,
        "Administrator",
        "Full access to this association",
        Permission::ALL,
    )
    .await
}

async fn sync_role(
    conn: &mut SqliteConnection,
    code: &str,
    name: &str,
    description: &str,
    permissions: &[Permission],
) -> Result<String, sqlx::Error> {
    let now = now_rfc3339();
    sqlx::query(
        "INSERT OR IGNORE INTO role (id, code, name, description, is_builtin, created_at, updated_at)
         VALUES (?, ?, ?, ?, 1, ?, ?)",
    )
    .bind(Uuid::new_v4().to_string())
    .bind(code)
    .bind(name)
    .bind(description)
    .bind(&now)
    .bind(&now)
    .execute(&mut *conn)
    .await?;

    sqlx::query(
        "UPDATE role
         SET name = ?, description = ?, is_builtin = 1, updated_at = ?
         WHERE code = ?",
    )
    .bind(name)
    .bind(description)
    .bind(&now)
    .bind(code)
    .execute(&mut *conn)
    .await?;

    let role_id: String = sqlx::query_scalar("SELECT id FROM role WHERE code = ?")
        .bind(code)
        .fetch_one(&mut *conn)
        .await?;

    sqlx::query("DELETE FROM role_permission WHERE role_id = ?")
        .bind(&role_id)
        .execute(&mut *conn)
        .await?;

    for permission in permissions {
        sqlx::query(
            "INSERT OR IGNORE INTO role_permission (role_id, permission_id)
             SELECT ?, id FROM permission WHERE code = ?",
        )
        .bind(&role_id)
        .bind(permission.as_str())
        .execute(&mut *conn)
        .await?;
    }

    Ok(role_id)
}

pub async fn find_by_username(
    pool: &SqlitePool,
    username: &str,
) -> Result<Option<UserRecord>, sqlx::Error> {
    sqlx::query_as::<_, UserRecord>(
        "SELECT id, username, password_hash, display_name, status, must_change_password
         FROM app_user WHERE username = ?",
    )
    .bind(username)
    .fetch_optional(pool)
    .await
}

pub async fn get_user(pool: &SqlitePool, user_id: &str) -> Result<Option<UserRecord>, sqlx::Error> {
    sqlx::query_as::<_, UserRecord>(
        "SELECT id, username, password_hash, display_name, status, must_change_password
         FROM app_user WHERE id = ?",
    )
    .bind(user_id)
    .fetch_optional(pool)
    .await
}

pub async fn insert_user(
    conn: &mut SqliteConnection,
    id: &str,
    username: &str,
    password_hash: &str,
    display_name: &str,
    now: &str,
) -> Result<(), sqlx::Error> {
    sqlx::query(
        "INSERT INTO app_user
           (id, username, password_hash, display_name, status, created_at, updated_at)
         VALUES (?, ?, ?, ?, 'active', ?, ?)",
    )
    .bind(id)
    .bind(username)
    .bind(password_hash)
    .bind(display_name)
    .bind(now)
    .bind(now)
    .execute(conn)
    .await?;

    Ok(())
}

pub async fn assign_role(
    conn: &mut SqliteConnection,
    user_id: &str,
    role_id: &str,
    association_id: &str,
    now: &str,
) -> Result<(), sqlx::Error> {
    sqlx::query(
        "INSERT INTO user_role
           (id, user_id, role_id, association_id, stage_id, created_at)
         VALUES (?, ?, ?, ?, NULL, ?)",
    )
    .bind(Uuid::new_v4().to_string())
    .bind(user_id)
    .bind(role_id)
    .bind(association_id)
    .bind(now)
    .execute(conn)
    .await?;

    Ok(())
}

pub async fn update_password(
    pool: &SqlitePool,
    user_id: &str,
    password_hash: &str,
    must_change_password: bool,
    now: &str,
) -> Result<(), sqlx::Error> {
    sqlx::query(
        "UPDATE app_user
         SET password_hash = ?, must_change_password = ?, updated_at = ?
         WHERE id = ?",
    )
    .bind(password_hash)
    .bind(if must_change_password { 1 } else { 0 })
    .bind(now)
    .bind(user_id)
    .execute(pool)
    .await?;
    Ok(())
}

pub async fn set_must_change_password(
    conn: &mut SqliteConnection,
    user_id: &str,
    must_change_password: bool,
    now: &str,
) -> Result<(), sqlx::Error> {
    sqlx::query("UPDATE app_user SET must_change_password = ?, updated_at = ? WHERE id = ?")
        .bind(if must_change_password { 1 } else { 0 })
        .bind(now)
        .bind(user_id)
        .execute(&mut *conn)
        .await?;
    Ok(())
}

pub async fn update_last_login(
    pool: &SqlitePool,
    user_id: &str,
    now: &str,
) -> Result<(), sqlx::Error> {
    sqlx::query("UPDATE app_user SET last_login_at = ?, updated_at = ? WHERE id = ?")
        .bind(now)
        .bind(now)
        .bind(user_id)
        .execute(pool)
        .await?;

    Ok(())
}

pub async fn session_roles(
    pool: &SqlitePool,
    user_id: &str,
    association_id: &str,
) -> Result<Vec<(String, String, Option<String>, Option<String>)>, sqlx::Error> {
    sqlx::query_as(
        "SELECT r.code, r.name, ur.stage_id, s.name
         FROM user_role ur
         JOIN role r ON r.id = ur.role_id
         LEFT JOIN stage s ON s.id = ur.stage_id
         WHERE ur.user_id = ? AND ur.association_id = ?
         ORDER BY r.name COLLATE NOCASE, s.name COLLATE NOCASE",
    )
    .bind(user_id)
    .bind(association_id)
    .fetch_all(pool)
    .await
}

/// Loads the user's verified association/stage scopes and permissions.
pub async fn load_scopes(
    pool: &SqlitePool,
    user_id: &str,
) -> Result<Vec<AssociationAccess>, sqlx::Error> {
    let rows: Vec<(String, Option<String>, String)> = sqlx::query_as(
        "SELECT ur.association_id, ur.stage_id, p.code
         FROM user_role ur
         JOIN role_permission rp ON rp.role_id = ur.role_id
         JOIN permission p ON p.id = rp.permission_id
         WHERE ur.user_id = ?",
    )
    .bind(user_id)
    .fetch_all(pool)
    .await?;

    let mut grouped: BTreeMap<(String, Option<String>), HashSet<Permission>> = BTreeMap::new();
    for (association_id, stage_id, code) in rows {
        if let Some(permission) = Permission::from_code(&code) {
            grouped
                .entry((association_id, stage_id))
                .or_default()
                .insert(permission);
        }
    }

    let mut scopes = Vec::with_capacity(grouped.len());
    for ((association_id, stage_id), permissions) in grouped {
        let association_id = Uuid::parse_str(&association_id)
            .map_err(|error| sqlx::Error::Decode(Box::new(error)))?;
        let stage_id = stage_id
            .map(|value| {
                Uuid::parse_str(&value).map_err(|error| sqlx::Error::Decode(Box::new(error)))
            })
            .transpose()?;
        scopes.push(AssociationAccess::new(
            association_id,
            stage_id,
            permissions,
        ));
    }

    Ok(scopes)
}
