//! Stage commands.
//!
//! Full stage management lands in Phase 4; setup and login need the initial list now.

use tauri::State;

use crate::errors::AppError;
use crate::features::auth::authorization::Permission;
use crate::features::auth::service as auth_service;
use crate::features::stages::{model::StageDto, service};
use crate::state::AppState;

#[tauri::command]
pub async fn list_stages(state: State<'_, AppState>) -> Result<Vec<StageDto>, AppError> {
    let pool = state.pool()?;
    let actor = auth_service::authorize(&pool, &state.session, Permission::StageRead).await?;
    service::list_for_actor(&pool, &actor).await
}
