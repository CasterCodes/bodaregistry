//! Role and permission administration commands.

use tauri::State;

use crate::errors::AppError;
use crate::features::auth::authorization::Permission;
use crate::features::auth::service as auth_service;
use crate::features::roles::{
    model::{CreateRoleRequest, PermissionDto, RoleDto, UpdateRoleRequest},
    service,
};
use crate::state::AppState;

#[tauri::command]
pub async fn list_roles(state: State<'_, AppState>) -> Result<Vec<RoleDto>, AppError> {
    let pool = state.pool()?;
    let actor = auth_service::authorize(&pool, &state.session, Permission::RoleRead).await?;
    service::list_for_actor(&pool, &actor).await
}

#[tauri::command]
pub async fn list_permissions(state: State<'_, AppState>) -> Result<Vec<PermissionDto>, AppError> {
    let pool = state.pool()?;
    let actor = auth_service::authorize(&pool, &state.session, Permission::RoleRead).await?;
    service::list_permissions_for_actor(&actor).await
}

#[tauri::command]
pub async fn create_role(
    state: State<'_, AppState>,
    request: CreateRoleRequest,
) -> Result<RoleDto, AppError> {
    let pool = state.pool()?;
    let actor = auth_service::authorize(&pool, &state.session, Permission::RoleManage).await?;
    service::create_for_actor(&pool, &actor, request).await
}

#[tauri::command]
pub async fn update_role(
    state: State<'_, AppState>,
    role_id: String,
    request: UpdateRoleRequest,
) -> Result<RoleDto, AppError> {
    let pool = state.pool()?;
    let actor = auth_service::authorize(&pool, &state.session, Permission::RoleManage).await?;
    service::update_for_actor(&pool, &actor, &role_id, request).await
}

#[tauri::command]
pub async fn delete_role(state: State<'_, AppState>, role_id: String) -> Result<(), AppError> {
    let pool = state.pool()?;
    let actor = auth_service::authorize(&pool, &state.session, Permission::RoleManage).await?;
    service::delete_for_actor(&pool, &actor, &role_id).await
}
