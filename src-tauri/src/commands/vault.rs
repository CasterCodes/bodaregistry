//! Encrypted database gate commands. These are intentionally available before login.

use tauri::State;

use crate::errors::AppError;
use crate::features::vault::model::{
    CreateVaultRequest, ProtectExistingVaultRequest, UnlockVaultRequest, VaultResult,
    VaultStatusDto,
};
use crate::features::vault::service::{self, UnlockedVault};
use crate::state::AppState;

#[tauri::command]
pub fn get_vault_status(state: State<'_, AppState>) -> VaultStatusDto {
    service::status(&state.location, state.is_unlocked())
}

#[tauri::command]
pub async fn create_vault(
    state: State<'_, AppState>,
    request: CreateVaultRequest,
) -> Result<VaultResult, AppError> {
    let unlocked = service::create(&state.location, request).await?;
    install(&state, unlocked).await
}

#[tauri::command]
pub async fn protect_existing_vault(
    state: State<'_, AppState>,
    request: ProtectExistingVaultRequest,
) -> Result<VaultResult, AppError> {
    let unlocked = service::protect_existing(&state.location, request).await?;
    install(&state, unlocked).await
}

#[tauri::command]
pub async fn unlock_vault(
    state: State<'_, AppState>,
    request: UnlockVaultRequest,
) -> Result<VaultResult, AppError> {
    let unlocked = service::unlock(&state.location, request).await?;
    install(&state, unlocked).await
}

#[tauri::command]
pub async fn lock_vault(state: State<'_, AppState>) -> Result<(), AppError> {
    state.lock().await
}

async fn install(
    state: &State<'_, AppState>,
    unlocked: UnlockedVault,
) -> Result<VaultResult, AppError> {
    let UnlockedVault { pool, key, result } = unlocked;
    state.lock().await?;
    state.unlock(pool, key)?;
    Ok(result)
}
