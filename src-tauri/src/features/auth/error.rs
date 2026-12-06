use crate::errors::DomainError;

/// Authentication and authorization failures.
#[derive(Debug, thiserror::Error)]
#[allow(dead_code)] // skeleton: consumed by Phase 3 auth commands
pub enum AuthError {
    #[error("Invalid username or password.")]
    InvalidCredentials,

    #[error("You must sign in to continue.")]
    Unauthenticated,

    #[error("You do not have permission to perform this action.")]
    Forbidden,

    #[error("Your session has expired. Please sign in again.")]
    SessionExpired,

    #[error("This account is inactive.")]
    AccountInactive,

    #[error("Setup is already complete.")]
    SetupComplete,

    #[error("Complete the first-time setup before signing in.")]
    SetupRequired,

    #[error("A user with this username already exists.")]
    UsernameTaken,

    #[error("You must set a new password before continuing.")]
    PasswordChangeRequired,

    #[error("Choose a password of at least 8 characters.")]
    WeakPassword,
}

impl DomainError for AuthError {
    fn code(&self) -> &'static str {
        match self {
            Self::InvalidCredentials => "AUTH_INVALID_CREDENTIALS",
            Self::Unauthenticated => "AUTH_UNAUTHENTICATED",
            Self::Forbidden => "AUTH_FORBIDDEN",
            Self::SessionExpired => "AUTH_SESSION_EXPIRED",
            Self::AccountInactive => "AUTH_ACCOUNT_INACTIVE",
            Self::SetupComplete => "AUTH_SETUP_COMPLETE",
            Self::SetupRequired => "AUTH_SETUP_REQUIRED",
            Self::UsernameTaken => "AUTH_USERNAME_TAKEN",
            Self::PasswordChangeRequired => "AUTH_PASSWORD_CHANGE_REQUIRED",
            Self::WeakPassword => "AUTH_WEAK_PASSWORD",
        }
    }
}
