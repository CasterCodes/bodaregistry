//! Association commands.

use tauri::State;

use crate::errors::AppError;
use crate::features::associations::{model::AssociationDto, service};
use crate::features::auth::authorization::Permission;
use crate::features::auth::service as auth_service;
use crate::state::AppState;

#[tauri::command]
pub async fn get_association(state: State<'_, AppState>) -> Result<AssociationDto, AppError> {
    let pool = state.pool()?;
    let actor = auth_service::authorize(&pool, &state.session, Permission::AssociationRead).await?;

    service::get_for_actor(&pool, &actor).await
}
