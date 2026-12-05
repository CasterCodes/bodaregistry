//! Association settings commands.
//!
//! Language and theme remain local application preferences and are not stored here.

use tauri::State;

use crate::errors::AppError;
use crate::features::auth::authorization::Permission;
use crate::features::auth::service as auth_service;
use crate::features::settings::{model::AssociationSettings, service};
use crate::state::AppState;

#[tauri::command]
pub async fn get_settings(state: State<'_, AppState>) -> Result<AssociationSettings, AppError> {
    let pool = state.pool()?;
    let actor = auth_service::authorize(&pool, &state.session, Permission::SettingsRead).await?;

    service::get_for_actor(&pool, &actor).await
}

#[tauri::command]
pub async fn update_settings(
    state: State<'_, AppState>,
    settings: AssociationSettings,
) -> Result<AssociationSettings, AppError> {
    let pool = state.pool()?;
    let actor = auth_service::authorize(&pool, &state.session, Permission::SettingsUpdate).await?;

    service::save_for_actor(&pool, &actor, &settings).await
}
