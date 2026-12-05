//! DTOs for the encrypted-database gate.

use serde::{Deserialize, Serialize};

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub enum VaultState {
    NeedsSetup,
    Plaintext,
    Locked,
    Unlocked,
    MissingDatabase,
    MissingKeystore,
    KeystoreInvalid,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct VaultStatusDto {
    pub state: VaultState,
    pub database_exists: bool,
    pub database_path: String,
    pub keystore_exists: bool,
    pub keystore_path: String,
    pub windows_key_available: bool,
    pub windows_key_enabled: bool,
}

#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct CreateVaultRequest {
    pub password: String,
    #[serde(default)]
    pub remember_on_windows: bool,
}

#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ProtectExistingVaultRequest {
    pub password: String,
    #[serde(default)]
    pub remember_on_windows: bool,
}

#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct UnlockVaultRequest {
    #[serde(default)]
    pub password: Option<String>,
    #[serde(default)]
    pub recovery_key: Option<String>,
    #[serde(default)]
    pub use_windows: bool,
    #[serde(default)]
    pub remember_on_windows: bool,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct VaultResult {
    pub state: VaultState,
    /// Present only when the key was just created. The UI must show it once.
    pub recovery_key: Option<String>,
    pub windows_key_enabled: bool,
    /// Stable error/notice code when a non-fatal convenience step failed.
    pub warning: Option<String>,
}
