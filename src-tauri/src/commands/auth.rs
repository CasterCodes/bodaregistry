//! Authentication and first-time setup commands.
//!
//! These are the only unauthenticated commands after startup; they are bootstrap-only and safe to
//! expose before a session exists.

use serde::Serialize;
use tauri::State;

use crate::application::workflows::setup::{self, CompleteSetupRequest};
use crate::errors::AppError;
use crate::features::associations::model::AssociationDto;
use crate::features::auth::model::{
    ChangePasswordRequest, LoginRequest, SessionDto, SetupStatusDto,
};
use crate::features::auth::service;
use crate::features::stages::model::StageDto;
use crate::state::AppState;

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct SetupResult {
    pub session: SessionDto,
    pub association: AssociationDto,
    pub stages: Vec<StageDto>,
}

#[tauri::command]
pub async fn get_setup_status(state: State<'_, AppState>) -> Result<SetupStatusDto, AppError> {
    let pool = state.pool()?;
    service::setup_status(&pool).await
}

#[tauri::command]
pub async fn complete_setup(
    state: State<'_, AppState>,
    request: CompleteSetupRequest,
) -> Result<SetupResult, AppError> {
    let pool = state.pool()?;
    let outcome = setup::complete_setup(&pool, request).await?;
    let (actor, session) = service::session_for_user(&pool, &outcome.user_id).await?;

    let mut slot = state
        .session
        .write()
        .map_err(|_| AppError::internal("session lock poisoned"))?;
    *slot = Some(actor);

    Ok(SetupResult {
        session,
        association: outcome.association,
        stages: outcome.stages,
    })
}

#[tauri::command]
pub async fn login(
    state: State<'_, AppState>,
    request: LoginRequest,
) -> Result<SessionDto, AppError> {
    let pool = state.pool()?;
    let (actor, session) = service::login(&pool, request).await?;

    let mut slot = state
        .session
        .write()
        .map_err(|_| AppError::internal("session lock poisoned"))?;
    *slot = Some(actor);

    Ok(session)
}

#[tauri::command]
pub async fn change_password(
    state: State<'_, AppState>,
    request: ChangePasswordRequest,
) -> Result<SessionDto, AppError> {
    let pool = state.pool()?;
    service::change_password(&pool, &state.session, request).await
}

#[tauri::command]
pub fn logout(state: State<'_, AppState>) -> Result<(), AppError> {
    service::logout(&state.session)
}

#[tauri::command]
pub async fn get_current_user(state: State<'_, AppState>) -> Result<Option<SessionDto>, AppError> {
    let pool = state.pool()?;
    service::current_session(&pool, &state.session).await
}
