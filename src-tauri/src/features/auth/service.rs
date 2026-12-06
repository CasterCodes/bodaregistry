//! Login, logout, and session orchestration.
//!
//! Session state is a cache. Authorization reloads scopes from the database so role changes take
//! effect without restarting the app.

use std::collections::BTreeSet;
use std::sync::RwLock;

use sqlx::SqlitePool;
use uuid::Uuid;

use crate::errors::AppError;
use crate::features::associations::repository as association_repository;
use crate::shared::time::now_rfc3339;
use crate::shared::validation::normalize_name;

use super::authorization::{AuthorizedActor, Permission};
use super::error::AuthError;
use super::model::{
    ChangePasswordRequest, LoginRequest, SessionAssociationDto, SessionDto, SessionRoleDto,
    SessionUserDto, SetupStatusDto,
};
use super::password;

/// Normalizes usernames for case-insensitive local sign-in.
pub fn normalize_username(username: &str) -> String {
    username.trim().to_ascii_lowercase()
}

pub async fn setup_status(pool: &SqlitePool) -> Result<SetupStatusDto, AppError> {
    let association = association_repository::exists(pool).await?;
    Ok(SetupStatusDto {
        complete: association,
        association_name: None,
    })
}

pub fn current_actor(
    session: &RwLock<Option<AuthorizedActor>>,
) -> Result<AuthorizedActor, AppError> {
    let guard = session
        .read()
        .map_err(|_| AppError::internal("session lock poisoned"))?;
    guard
        .clone()
        .ok_or_else(|| AuthError::Unauthenticated.into())
}

/// Reloads the actor from the database and requires one permission on the primary association.
pub async fn authorize(
    pool: &SqlitePool,
    session: &RwLock<Option<AuthorizedActor>>,
    permission: Permission,
) -> Result<AuthorizedActor, AppError> {
    let user_id = current_actor(session)?.user_id().to_string();
    let user = super::repository::get_user(pool, &user_id)
        .await?
        .ok_or(AuthError::Unauthenticated)?;
    if user.must_change_password != 0 {
        return Err(AuthError::PasswordChangeRequired.into());
    }
    let actor = load_actor(pool, &user_id).await?;
    let scope = actor.primary_scope()?;
    actor.require(scope.association_id(), permission)?;
    Ok(actor)
}

pub async fn login(
    pool: &SqlitePool,
    request: LoginRequest,
) -> Result<(AuthorizedActor, SessionDto), AppError> {
    if !association_repository::exists(pool).await? {
        return Err(AuthError::SetupRequired.into());
    }

    let username = normalize_username(&request.username);
    let user = super::repository::find_by_username(pool, &username)
        .await?
        .ok_or(AuthError::InvalidCredentials)?;

    let password = request.password;
    let stored_hash = user.password_hash.clone();
    let valid = tokio::task::spawn_blocking(move || password::verify(&password, &stored_hash))
        .await
        .map_err(|error| AppError::internal(format!("password verification task: {error}")))?
        .map_err(|error| AppError::internal(format!("password verification: {error}")))?;

    if !valid {
        return Err(AuthError::InvalidCredentials.into());
    }

    if user.status != "active" {
        return Err(AuthError::AccountInactive.into());
    }

    let now = now_rfc3339();
    super::repository::update_last_login(pool, &user.id, &now).await?;

    session_for_user(pool, &user.id).await
}

pub async fn current_session(
    pool: &SqlitePool,
    session: &RwLock<Option<AuthorizedActor>>,
) -> Result<Option<SessionDto>, AppError> {
    let user_id = {
        let guard = session
            .read()
            .map_err(|_| AppError::internal("session lock poisoned"))?;
        guard.as_ref().map(|actor| actor.user_id().to_string())
    };
    let Some(user_id) = user_id else {
        return Ok(None);
    };

    match session_for_user(pool, &user_id).await {
        Ok((_, dto)) => Ok(Some(dto)),
        Err(AppError::Auth(AuthError::AccountInactive)) => Ok(None),
        Err(error) => Err(error),
    }
}

pub fn logout(session: &RwLock<Option<AuthorizedActor>>) -> Result<(), AppError> {
    let mut guard = session
        .write()
        .map_err(|_| AppError::internal("session lock poisoned"))?;
    *guard = None;
    Ok(())
}

pub async fn session_for_user(
    pool: &SqlitePool,
    user_id: &str,
) -> Result<(AuthorizedActor, SessionDto), AppError> {
    let user = super::repository::get_user(pool, user_id)
        .await?
        .ok_or(AuthError::InvalidCredentials)?;

    if user.status != "active" {
        return Err(AuthError::AccountInactive.into());
    }

    let actor = load_actor(pool, &user.id).await?;
    let primary = actor.primary_scope()?;
    let association =
        association_repository::get_by_id(pool, &primary.association_id().to_string())
            .await?
            .ok_or(AuthError::Forbidden)?;

    let mut permissions = BTreeSet::new();
    for scope in actor.scopes() {
        for permission in scope.permissions() {
            permissions.insert(permission.as_str());
        }
    }

    let roles =
        super::repository::session_roles(pool, &user.id, &primary.association_id().to_string())
            .await?
            .into_iter()
            .map(|(code, name, stage_id, stage_name)| SessionRoleDto {
                code,
                name,
                stage_id,
                stage_name,
            })
            .collect();

    let dto = SessionDto {
        user: SessionUserDto {
            id: user.id,
            username: user.username,
            display_name: user.display_name,
        },
        association: SessionAssociationDto {
            id: association.id,
            name: association.name,
        },
        permissions: permissions.into_iter().map(ToOwned::to_owned).collect(),
        roles,
        must_change_password: user.must_change_password != 0,
    };

    Ok((actor, dto))
}

pub async fn change_password(
    pool: &SqlitePool,
    session: &RwLock<Option<AuthorizedActor>>,
    request: ChangePasswordRequest,
) -> Result<SessionDto, AppError> {
    let user_id = current_actor(session)?.user_id().to_string();
    let user = super::repository::get_user(pool, &user_id)
        .await?
        .ok_or(AuthError::Unauthenticated)?;

    if request.new_password.chars().count() < 8 {
        return Err(AuthError::WeakPassword.into());
    }

    let current_password = request.current_password;
    let stored_hash = user.password_hash.clone();
    let valid =
        tokio::task::spawn_blocking(move || password::verify(&current_password, &stored_hash))
            .await
            .map_err(|error| AppError::internal(format!("password verification task: {error}")))?
            .map_err(|error| AppError::internal(format!("password verification: {error}")))?;

    if !valid {
        return Err(AuthError::InvalidCredentials.into());
    }

    let new_password = request.new_password;
    let password_hash = tokio::task::spawn_blocking(move || password::hash(&new_password))
        .await
        .map_err(|error| AppError::internal(format!("password hash task: {error}")))?
        .map_err(|error| AppError::internal(format!("password hashing: {error}")))?;

    let now = now_rfc3339();
    super::repository::update_password(pool, &user_id, &password_hash, false, &now).await?;
    let (_, dto) = session_for_user(pool, &user_id).await?;
    Ok(dto)
}

pub async fn load_actor(pool: &SqlitePool, user_id: &str) -> Result<AuthorizedActor, AppError> {
    let scopes = super::repository::load_scopes(pool, user_id).await?;
    if scopes.is_empty() {
        return Err(AuthError::Forbidden.into());
    }

    let parsed_user_id = Uuid::parse_str(user_id)
        .map_err(|error| AppError::internal(format!("invalid user id: {error}")))?;

    Ok(AuthorizedActor::new(parsed_user_id, scopes))
}

pub fn display_name(value: &str) -> String {
    normalize_name(value)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn usernames_are_trimmed_and_lowercased() {
        assert_eq!(normalize_username("  JKamau "), "jkamau");
    }
}
