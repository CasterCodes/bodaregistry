//! Application account administration and role assignment commands.

use tauri::State;

use crate::errors::AppError;
use crate::features::auth::authorization::Permission;
use crate::features::auth::service as auth_service;
use crate::features::users::{
    model::{
        CreateUserRequest, CreateUserResult, ResetPasswordResult, ResetUserPasswordRequest,
        SetUserRolesRequest, UpdateUserRequest, UserDto,
    },
    service,
};
use crate::state::AppState;

#[tauri::command]
pub async fn list_users(state: State<'_, AppState>) -> Result<Vec<UserDto>, AppError> {
    let pool = state.pool()?;
    let actor = auth_service::authorize(&pool, &state.session, Permission::UserRead).await?;
    service::list_for_actor(&pool, &actor).await
}

#[tauri::command]
pub async fn create_user(
    state: State<'_, AppState>,
    request: CreateUserRequest,
) -> Result<CreateUserResult, AppError> {
    let pool = state.pool()?;
    let actor = auth_service::authorize(&pool, &state.session, Permission::UserCreate).await?;
    service::create_for_actor(&pool, &actor, request).await
}

#[tauri::command]
pub async fn update_user(
    state: State<'_, AppState>,
    user_id: String,
    request: UpdateUserRequest,
) -> Result<UserDto, AppError> {
    let pool = state.pool()?;
    let actor = auth_service::authorize(&pool, &state.session, Permission::UserUpdate).await?;
    service::update_for_actor(&pool, &actor, &user_id, request).await
}

#[tauri::command]
pub async fn deactivate_user(
    state: State<'_, AppState>,
    user_id: String,
) -> Result<UserDto, AppError> {
    let pool = state.pool()?;
    let actor = auth_service::authorize(&pool, &state.session, Permission::UserDeactivate).await?;
    service::deactivate_for_actor(&pool, &actor, &user_id).await
}

#[tauri::command]
pub async fn reset_user_password(
    state: State<'_, AppState>,
    request: ResetUserPasswordRequest,
) -> Result<ResetPasswordResult, AppError> {
    let pool = state.pool()?;
    let actor = auth_service::authorize(&pool, &state.session, Permission::UserUpdate).await?;
    service::reset_password_for_actor(&pool, &actor, request).await
}

#[tauri::command]
pub async fn set_user_roles(
    state: State<'_, AppState>,
    request: SetUserRolesRequest,
) -> Result<UserDto, AppError> {
    let pool = state.pool()?;
    let actor = auth_service::authorize(&pool, &state.session, Permission::UserUpdate).await?;
    service::set_roles_for_actor(&pool, &actor, request).await
}
