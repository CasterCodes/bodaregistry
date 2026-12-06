//! Application error boundary.
//!
//! Only [`AppError`] crosses the Tauri IPC boundary. Domain errors live with their feature and
//! implement [`DomainError`]; they are composed into `AppError` with `From`. Public messages are
//! safe for the UI, while SQL, paths, and credentials stay in logs.

#![allow(dead_code)] // foundational contract: consumed by Phase 3 commands

use serde::ser::SerializeStruct;
use serde::{Serialize, Serializer};

use crate::application::workflows::setup::SetupError;
use crate::features::auth::error::AuthError;
use crate::features::roles::error::RoleError;
use crate::features::storage::error::StorageError;
use crate::features::users::error::UserError;
use crate::features::vault::error::VaultError;

/// A stable, user-safe domain error.
///
/// `code` is language-independent and translated by the frontend as `errors.<CODE>`.
pub trait DomainError: std::error::Error + Send + Sync + 'static {
    /// Stable error code, e.g. `AUTH_FORBIDDEN` or `RIDER_PHONE_CONFLICT`.
    fn code(&self) -> &'static str;

    /// User-safe English fallback. Never include SQL, filesystem paths, or credentials.
    fn public_message(&self) -> String {
        self.to_string()
    }
}

/// The only error type returned by Tauri commands.
#[derive(Debug, thiserror::Error)]
pub enum AppError {
    #[error(transparent)]
    Auth(#[from] AuthError),

    #[error(transparent)]
    Setup(#[from] SetupError),

    #[error(transparent)]
    Role(#[from] RoleError),

    #[error(transparent)]
    User(#[from] UserError),

    #[error(transparent)]
    Storage(#[from] StorageError),

    #[error(transparent)]
    Vault(#[from] VaultError),

    #[error("A database error occurred.")]
    Database(#[from] sqlx::Error),

    #[error("A filesystem error occurred.")]
    Io(#[from] std::io::Error),

    #[error("An internal error occurred.")]
    Internal(String),
}

impl AppError {
    /// Wraps internal detail without exposing it to the frontend.
    pub fn internal(detail: impl Into<String>) -> Self {
        Self::Internal(detail.into())
    }

    pub fn code(&self) -> &'static str {
        match self {
            Self::Auth(error) => error.code(),
            Self::Setup(error) => error.code(),
            Self::Role(error) => error.code(),
            Self::User(error) => error.code(),
            Self::Storage(error) => error.code(),
            Self::Vault(error) => error.code(),
            Self::Database(_) => "DATABASE",
            Self::Io(_) => "IO",
            Self::Internal(_) => "INTERNAL",
        }
    }

    pub fn public_message(&self) -> String {
        match self {
            Self::Auth(error) => error.public_message(),
            Self::Setup(error) => error.public_message(),
            Self::Role(error) => error.public_message(),
            Self::User(error) => error.public_message(),
            Self::Storage(error) => error.public_message(),
            Self::Vault(error) => error.public_message(),
            Self::Database(_) => "A database error occurred.".to_owned(),
            Self::Io(_) => "A filesystem error occurred.".to_owned(),
            Self::Internal(_) => "An internal error occurred.".to_owned(),
        }
    }
}

impl Serialize for AppError {
    fn serialize<S: Serializer>(&self, serializer: S) -> Result<S::Ok, S::Error> {
        let mut state = serializer.serialize_struct("AppError", 2)?;
        state.serialize_field("code", self.code())?;
        state.serialize_field("message", &self.public_message())?;
        state.end()
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn serializes_domain_error_code_and_safe_message() {
        let value = serde_json::to_value(AppError::from(AuthError::Forbidden)).unwrap();
        assert_eq!(value["code"], "AUTH_FORBIDDEN");
        assert_eq!(
            value["message"],
            "You do not have permission to perform this action."
        );
    }

    #[test]
    fn database_errors_do_not_leak_details() {
        let value = serde_json::to_value(AppError::from(sqlx::Error::RowNotFound)).unwrap();
        assert_eq!(value["code"], "DATABASE");
        assert_eq!(value["message"], "A database error occurred.");
    }

    #[test]
    fn internal_errors_do_not_leak_details() {
        let value = serde_json::to_value(AppError::internal("SELECT * FROM app_user")).unwrap();
        assert_eq!(value["code"], "INTERNAL");
        assert_eq!(value["message"], "An internal error occurred.");
    }
}
