//! Database storage information and data-location switching.

use tauri::State;

use crate::errors::AppError;
use crate::features::auth::authorization::Permission;
use crate::features::auth::service as auth_service;
use crate::features::storage::{
    model::{StorageInfo, SwitchDataLocationRequest, SwitchDataLocationResult},
    service,
};
use crate::state::AppState;

#[tauri::command]
pub async fn get_storage_info(state: State<'_, AppState>) -> Result<StorageInfo, AppError> {
    let pool = state.pool()?;
    auth_service::authorize(&pool, &state.session, Permission::SettingsRead).await?;

    service::info(&pool, &state.location).await
}

#[tauri::command]
pub async fn switch_data_location(
    state: State<'_, AppState>,
    request: SwitchDataLocationRequest,
) -> Result<SwitchDataLocationResult, AppError> {
    let pool = state.pool()?;
    let key = state.database_key()?;
    auth_service::authorize(&pool, &state.session, Permission::SettingsUpdate).await?;

    let result = service::switch_location(
        &pool,
        &state.location,
        &request.target_directory,
        Some(&key),
    )
    .await?;

    if result.restart_required {
        tauri_plugin_log::log::info!(
            "Data location switched to {}; restart required",
            result.data_directory
        );
    }

    Ok(result)
}
