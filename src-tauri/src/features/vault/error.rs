//! Database vault (encryption) failures.
//!
//! Messages are user-safe. Cryptographic detail stays in logs, never in IPC responses.

use crate::errors::DomainError;

#[derive(Debug, thiserror::Error)]
pub enum VaultError {
    #[error("The database is locked. Unlock it to continue.")]
    Locked,

    #[error("The database is already configured.")]
    AlreadyInitialized,

    #[error("The database has not been configured yet.")]
    NotInitialized,

    #[error("The master password must be at least 12 characters.")]
    WeakPassword,

    #[error("The master password is incorrect.")]
    InvalidPassword,

    #[error("The recovery key is invalid or does not match this database.")]
    InvalidRecoveryKey,

    #[error("The database key is invalid.")]
    InvalidKey,

    #[error("The database encryption key file is missing.")]
    KeystoreMissing,

    #[error("The database encryption key file is invalid or has been modified.")]
    KeystoreInvalid,

    #[error("The encrypted database file is missing.")]
    DatabaseMissing,

    #[error("The existing database is not a plaintext SQLite database.")]
    DatabaseAlreadyEncrypted,

    #[error("The existing plaintext database could not be encrypted.")]
    MigrationFailed,

    #[error("Windows key protection is not available on this computer.")]
    WindowsUnavailable,

    #[error("Windows could not protect the database key.")]
    WindowsProtectionFailed,

    #[error("Could not access the database files.")]
    Io,
}

impl DomainError for VaultError {
    fn code(&self) -> &'static str {
        match self {
            Self::Locked => "VAULT_LOCKED",
            Self::AlreadyInitialized => "VAULT_ALREADY_INITIALIZED",
            Self::NotInitialized => "VAULT_NOT_INITIALIZED",
            Self::WeakPassword => "VAULT_WEAK_PASSWORD",
            Self::InvalidPassword => "VAULT_INVALID_PASSWORD",
            Self::InvalidRecoveryKey => "VAULT_INVALID_RECOVERY_KEY",
            Self::InvalidKey => "VAULT_INVALID_KEY",
            Self::KeystoreMissing => "VAULT_KEYSTORE_MISSING",
            Self::KeystoreInvalid => "VAULT_KEYSTORE_INVALID",
            Self::DatabaseMissing => "VAULT_DATABASE_MISSING",
            Self::DatabaseAlreadyEncrypted => "VAULT_DATABASE_ALREADY_ENCRYPTED",
            Self::MigrationFailed => "VAULT_MIGRATION_FAILED",
            Self::WindowsUnavailable => "VAULT_WINDOWS_UNAVAILABLE",
            Self::WindowsProtectionFailed => "VAULT_WINDOWS_KEY_FAILED",
            Self::Io => "VAULT_IO",
        }
    }
}
