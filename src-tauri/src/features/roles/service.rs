//! Role administration rules.

use std::collections::BTreeSet;

use sqlx::SqlitePool;
use uuid::Uuid;

use crate::errors::AppError;
use crate::features::auth::authorization::{AuthorizedActor, Permission};
use crate::shared::time::now_rfc3339;
use crate::shared::validation::normalize_name;

use super::error::RoleError;
use super::model::{CreateRoleRequest, PermissionDto, RoleDto, RoleRow, UpdateRoleRequest};
use super::repository;

const MAX_DESCRIPTION: usize = 240;

fn dto(row: RoleRow, permissions: Vec<String>) -> RoleDto {
    RoleDto {
        id: row.id,
        code: row.code,
        name: row.name,
        description: row.description,
        is_builtin: row.is_builtin != 0,
        permissions,
        user_count: row.user_count,
        created_at: row.created_at,
        updated_at: row.updated_at,
    }
}

fn require(actor: &AuthorizedActor, permission: Permission) -> Result<(), AppError> {
    let scope = actor.primary_scope()?;
    actor.require(scope.association_id(), permission)?;
    Ok(())
}

fn validate_name(value: &str) -> Result<String, AppError> {
    let name = normalize_name(value);
    if !(2..=80).contains(&name.chars().count()) {
        return Err(RoleError::InvalidName.into());
    }
    Ok(name)
}

fn validate_description(value: Option<&str>) -> Result<Option<String>, AppError> {
    let Some(value) = value else {
        return Ok(None);
    };
    let description = value.trim();
    if description.is_empty() {
        return Ok(None);
    }
    if description.chars().count() > MAX_DESCRIPTION {
        return Err(RoleError::InvalidDescription.into());
    }
    Ok(Some(description.to_owned()))
}

fn validate_permissions(values: &[String]) -> Result<Vec<String>, AppError> {
    let mut permissions = BTreeSet::new();
    for value in values {
        let Some(permission) = Permission::from_code(value) else {
            return Err(RoleError::UnknownPermission.into());
        };
        permissions.insert(permission.as_str().to_owned());
    }
    Ok(permissions.into_iter().collect())
}

fn slugify(name: &str) -> String {
    let mut value = String::with_capacity(name.len());
    let mut previous_dash = false;
    for character in name.chars().flat_map(char::to_lowercase) {
        if character.is_ascii_alphanumeric() {
            value.push(character);
            previous_dash = false;
        } else if !previous_dash && !value.is_empty() {
            value.push('-');
            previous_dash = true;
        }
    }
    while value.ends_with('-') {
        value.pop();
    }
    if value.is_empty() {
        "custom-role".to_owned()
    } else {
        value
    }
}

async fn unique_code(conn: &mut sqlx::SqliteConnection, name: &str) -> Result<String, AppError> {
    let base = slugify(name);
    let mut candidate = base.clone();
    let mut suffix = 2_u32;
    while repository::role_code_exists(conn, &candidate).await? {
        candidate = format!("{base}-{suffix}");
        suffix += 1;
    }
    Ok(candidate)
}

pub fn permission_catalog() -> Vec<PermissionDto> {
    Permission::ALL
        .iter()
        .map(|permission| {
            let code = permission.as_str();
            let (group, action) = code.split_once(':').unwrap_or(("general", code));
            let label = action
                .split('_')
                .map(|part| {
                    let mut chars = part.chars();
                    match chars.next() {
                        Some(first) => format!("{}{}", first.to_uppercase(), chars.as_str()),
                        None => String::new(),
                    }
                })
                .collect::<Vec<_>>()
                .join(" ");
            PermissionDto {
                code: code.to_owned(),
                group: group.to_owned(),
                label,
                description: code.to_owned(),
            }
        })
        .collect()
}

pub async fn list_for_actor(
    pool: &SqlitePool,
    actor: &AuthorizedActor,
) -> Result<Vec<RoleDto>, AppError> {
    require(actor, Permission::RoleRead)?;
    let rows = repository::list_roles(pool).await?;
    let mut permissions = repository::role_permissions(pool).await?;
    Ok(rows
        .into_iter()
        .map(|row| {
            let values = permissions.remove(&row.id).unwrap_or_default();
            dto(row, values)
        })
        .collect())
}

pub async fn list_permissions_for_actor(
    actor: &AuthorizedActor,
) -> Result<Vec<PermissionDto>, AppError> {
    require(actor, Permission::RoleRead)?;
    Ok(permission_catalog())
}

pub async fn create_for_actor(
    pool: &SqlitePool,
    actor: &AuthorizedActor,
    request: CreateRoleRequest,
) -> Result<RoleDto, AppError> {
    require(actor, Permission::RoleManage)?;
    let name = validate_name(&request.name)?;
    let description = validate_description(request.description.as_deref())?;
    let permissions = validate_permissions(&request.permissions)?;
    let now = now_rfc3339();
    let mut tx = pool.begin().await?;
    let code = unique_code(&mut tx, &name).await?;
    let id = Uuid::new_v4().to_string();
    repository::insert_role(&mut tx, &id, &code, &name, description.as_deref(), &now).await?;
    repository::replace_permissions(&mut tx, &id, &permissions).await?;
    tx.commit().await?;

    let row = repository::get_role(pool, &id)
        .await?
        .ok_or(RoleError::NotFound)?;
    Ok(dto(row, permissions))
}

pub async fn update_for_actor(
    pool: &SqlitePool,
    actor: &AuthorizedActor,
    role_id: &str,
    request: UpdateRoleRequest,
) -> Result<RoleDto, AppError> {
    require(actor, Permission::RoleManage)?;
    let existing = repository::get_role(pool, role_id)
        .await?
        .ok_or(RoleError::NotFound)?;
    if existing.is_builtin != 0 {
        return Err(RoleError::BuiltinProtected.into());
    }

    let name = validate_name(&request.name)?;
    let description = validate_description(request.description.as_deref())?;
    let permissions = validate_permissions(&request.permissions)?;
    let now = now_rfc3339();
    let mut tx = pool.begin().await?;
    repository::update_role(&mut tx, role_id, &name, description.as_deref(), &now).await?;
    repository::replace_permissions(&mut tx, role_id, &permissions).await?;
    tx.commit().await?;

    let row = repository::get_role(pool, role_id)
        .await?
        .ok_or(RoleError::NotFound)?;
    Ok(dto(row, permissions))
}

pub async fn delete_for_actor(
    pool: &SqlitePool,
    actor: &AuthorizedActor,
    role_id: &str,
) -> Result<(), AppError> {
    require(actor, Permission::RoleManage)?;
    let existing = repository::get_role(pool, role_id)
        .await?
        .ok_or(RoleError::NotFound)?;
    if existing.is_builtin != 0 {
        return Err(RoleError::BuiltinProtected.into());
    }
    if existing.user_count > 0 {
        return Err(RoleError::InUse.into());
    }
    repository::delete_role(pool, role_id).await?;
    Ok(())
}
