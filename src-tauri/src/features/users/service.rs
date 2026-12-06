//! Account and role-assignment rules.

use std::collections::BTreeSet;

use sqlx::SqlitePool;
use uuid::Uuid;
use zeroize::Zeroizing;

use crate::errors::AppError;
use crate::features::auth::authorization::{AuthorizedActor, Permission};
use crate::features::auth::password;
use crate::features::auth::repository as auth_repository;
use crate::features::auth::service::normalize_username;
use crate::shared::time::now_rfc3339;
use crate::shared::validation::normalize_name;

use super::error::UserError;
use super::model::{
    CreateUserRequest, CreateUserResult, ResetPasswordResult, ResetUserPasswordRequest,
    SetUserRolesRequest, UpdateUserRequest, UserDto, UserRoleDto, UserRow,
};
use super::repository;

fn require(actor: &AuthorizedActor, permission: Permission) -> Result<(), AppError> {
    let scope = actor.primary_scope()?;
    actor.require(scope.association_id(), permission)?;
    Ok(())
}

fn valid_username(username: &str) -> bool {
    let length = username.chars().count();
    if !(3..=32).contains(&length) {
        return false;
    }
    username
        .chars()
        .all(|character| character.is_ascii_alphanumeric() || matches!(character, '.' | '-' | '_'))
}

fn validate_display_name(value: &str) -> Result<String, AppError> {
    let name = normalize_name(value);
    if !(2..=80).contains(&name.chars().count()) {
        return Err(UserError::InvalidDisplayName.into());
    }
    Ok(name)
}

fn normalized_role_ids(values: &[String]) -> Result<Vec<String>, AppError> {
    let mut roles = BTreeSet::new();
    for value in values {
        let value = value.trim();
        if !value.is_empty() {
            roles.insert(value.to_owned());
        }
    }
    if roles.is_empty() {
        return Err(UserError::RoleRequired.into());
    }
    Ok(roles.into_iter().collect())
}

fn dto(row: UserRow, roles: Vec<UserRoleDto>, current_user_id: &str) -> UserDto {
    UserDto {
        is_current_user: row.id == current_user_id,
        id: row.id,
        username: row.username,
        display_name: row.display_name,
        status: row.status,
        must_change_password: row.must_change_password != 0,
        roles,
        last_login_at: row.last_login_at,
        created_at: row.created_at,
        updated_at: row.updated_at,
    }
}

async fn user_dto(
    pool: &SqlitePool,
    row: UserRow,
    association_id: &str,
    current_user_id: &str,
) -> Result<UserDto, AppError> {
    let roles = repository::roles_for_user(pool, &row.id, association_id)
        .await?
        .into_iter()
        .map(|role| UserRoleDto {
            id: role.id,
            role_id: role.role_id,
            role_code: role.role_code,
            role_name: role.role_name,
            association_id: role.association_id,
            stage_id: role.stage_id,
            stage_name: role.stage_name,
        })
        .collect();
    Ok(dto(row, roles, current_user_id))
}

pub async fn list_for_actor(
    pool: &SqlitePool,
    actor: &AuthorizedActor,
) -> Result<Vec<UserDto>, AppError> {
    require(actor, Permission::UserRead)?;
    let scope = actor.primary_scope()?;
    let association_id = scope.association_id().to_string();
    let current_user_id = actor.user_id().to_string();
    let users = repository::list_users(pool).await?;
    let mut result = Vec::with_capacity(users.len());
    for user in users {
        result.push(user_dto(pool, user, &association_id, &current_user_id).await?);
    }
    Ok(result)
}

pub async fn create_for_actor(
    pool: &SqlitePool,
    actor: &AuthorizedActor,
    request: CreateUserRequest,
) -> Result<CreateUserResult, AppError> {
    require(actor, Permission::UserCreate)?;
    let scope = actor.primary_scope()?;
    let association_id = scope.association_id().to_string();
    let current_user_id = actor.user_id().to_string();

    let username = normalize_username(&request.username);
    if !valid_username(&username) {
        return Err(UserError::InvalidUsername.into());
    }
    if repository::username_exists(pool, &username).await? {
        return Err(UserError::UsernameTaken.into());
    }
    let display_name = validate_display_name(&request.display_name)?;
    let role_ids = normalized_role_ids(&request.role_ids)?;

    let mut connection = pool.acquire().await?;
    if !repository::roles_exist(&mut connection, &role_ids).await? {
        return Err(UserError::RoleNotFound.into());
    }
    drop(connection);

    let temporary_password = password::generate_temporary_password();
    let password = Zeroizing::new(temporary_password.clone());
    let password_hash = tokio::task::spawn_blocking(move || password::hash(&password))
        .await
        .map_err(|error| AppError::internal(format!("password hash task: {error}")))?
        .map_err(|error| AppError::internal(format!("password hashing: {error}")))?;

    let user_id = Uuid::new_v4().to_string();
    let now = now_rfc3339();
    let mut tx = pool.begin().await?;
    repository::insert_user(
        &mut tx,
        &user_id,
        &username,
        &password_hash,
        &display_name,
        &now,
    )
    .await?;
    repository::replace_association_roles(&mut tx, &user_id, &association_id, &role_ids, &now)
        .await?;
    auth_repository::set_must_change_password(&mut tx, &user_id, true, &now).await?;
    tx.commit().await?;

    let row = repository::find_user(pool, &user_id)
        .await?
        .ok_or(UserError::NotFound)?;
    let user = user_dto(pool, row, &association_id, &current_user_id).await?;
    Ok(CreateUserResult {
        user,
        temporary_password,
    })
}

pub async fn update_for_actor(
    pool: &SqlitePool,
    actor: &AuthorizedActor,
    user_id: &str,
    request: UpdateUserRequest,
) -> Result<UserDto, AppError> {
    require(actor, Permission::UserUpdate)?;
    let scope = actor.primary_scope()?;
    let association_id = scope.association_id().to_string();
    let current_user_id = actor.user_id().to_string();

    let existing = repository::find_user(pool, user_id)
        .await?
        .ok_or(UserError::NotFound)?;
    let display_name = validate_display_name(&request.display_name)?;
    let status = request.status.trim().to_ascii_lowercase();
    if !matches!(status.as_str(), "active" | "inactive") {
        return Err(UserError::InvalidStatus.into());
    }
    if existing.id == current_user_id && status == "inactive" {
        return Err(UserError::CannotDeactivateSelf.into());
    }

    let now = now_rfc3339();
    repository::update_user(pool, user_id, &display_name, &status, &now).await?;
    let updated = repository::find_user(pool, user_id)
        .await?
        .ok_or(UserError::NotFound)?;
    user_dto(pool, updated, &association_id, &current_user_id).await
}

pub async fn deactivate_for_actor(
    pool: &SqlitePool,
    actor: &AuthorizedActor,
    user_id: &str,
) -> Result<UserDto, AppError> {
    require(actor, Permission::UserDeactivate)?;
    let scope = actor.primary_scope()?;
    let association_id = scope.association_id().to_string();
    let current_user_id = actor.user_id().to_string();
    if user_id == current_user_id {
        return Err(UserError::CannotDeactivateSelf.into());
    }
    let existing = repository::find_user(pool, user_id)
        .await?
        .ok_or(UserError::NotFound)?;
    let now = now_rfc3339();
    repository::update_user(pool, &existing.id, &existing.display_name, "inactive", &now).await?;
    let updated = repository::find_user(pool, &existing.id)
        .await?
        .ok_or(UserError::NotFound)?;
    user_dto(pool, updated, &association_id, &current_user_id).await
}

pub async fn set_roles_for_actor(
    pool: &SqlitePool,
    actor: &AuthorizedActor,
    request: SetUserRolesRequest,
) -> Result<UserDto, AppError> {
    require(actor, Permission::UserUpdate)?;
    let scope = actor.primary_scope()?;
    let association_id = scope.association_id().to_string();
    let current_user_id = actor.user_id().to_string();
    if request.user_id == current_user_id {
        return Err(UserError::CannotChangeOwnRoles.into());
    }
    let existing = repository::find_user(pool, &request.user_id)
        .await?
        .ok_or(UserError::NotFound)?;
    let role_ids = normalized_role_ids(&request.role_ids)?;

    let mut tx = pool.begin().await?;
    if !repository::roles_exist(&mut tx, &role_ids).await? {
        return Err(UserError::RoleNotFound.into());
    }
    let now = now_rfc3339();
    repository::replace_association_roles(
        &mut tx,
        &request.user_id,
        &association_id,
        &role_ids,
        &now,
    )
    .await?;
    tx.commit().await?;

    let updated = repository::find_user(pool, &existing.id)
        .await?
        .ok_or(UserError::NotFound)?;
    user_dto(pool, updated, &association_id, &current_user_id).await
}

pub async fn reset_password_for_actor(
    pool: &SqlitePool,
    actor: &AuthorizedActor,
    request: ResetUserPasswordRequest,
) -> Result<ResetPasswordResult, AppError> {
    require(actor, Permission::UserUpdate)?;
    let scope = actor.primary_scope()?;
    let association_id = scope.association_id().to_string();
    let current_user_id = actor.user_id().to_string();
    if request.user_id == current_user_id {
        return Err(UserError::CannotResetOwnPassword.into());
    }
    let existing = repository::find_user(pool, &request.user_id)
        .await?
        .ok_or(UserError::NotFound)?;

    let admin = auth_repository::get_user(pool, &current_user_id)
        .await?
        .ok_or(UserError::InvalidAdminPassword)?;
    let current_password = Zeroizing::new(request.current_password);
    let stored_hash = admin.password_hash.clone();
    let valid =
        tokio::task::spawn_blocking(move || password::verify(&current_password, &stored_hash))
            .await
            .map_err(|error| AppError::internal(format!("password verification task: {error}")))?
            .map_err(|error| AppError::internal(format!("password verification: {error}")))?;
    if !valid {
        return Err(UserError::InvalidAdminPassword.into());
    }

    let temporary_password = password::generate_temporary_password();
    let password = Zeroizing::new(temporary_password.clone());
    let password_hash = tokio::task::spawn_blocking(move || password::hash(&password))
        .await
        .map_err(|error| AppError::internal(format!("password hash task: {error}")))?
        .map_err(|error| AppError::internal(format!("password hashing: {error}")))?;
    let now = now_rfc3339();
    auth_repository::update_password(pool, &existing.id, &password_hash, true, &now).await?;

    let updated = repository::find_user(pool, &existing.id)
        .await?
        .ok_or(UserError::NotFound)?;
    let user = user_dto(pool, updated, &association_id, &current_user_id).await?;
    Ok(ResetPasswordResult {
        user,
        temporary_password,
    })
}
