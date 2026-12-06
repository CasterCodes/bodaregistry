//! Account administration failures.

use crate::errors::DomainError;

#[derive(Debug, thiserror::Error)]
pub enum UserError {
    #[error("That user could not be found.")]
    NotFound,

    #[error("Enter a valid username.")]
    InvalidUsername,

    #[error("That username is already in use.")]
    UsernameTaken,

    #[error("Enter the user's full name.")]
    InvalidDisplayName,

    #[error("Choose a password of at least 8 characters.")]
    WeakPassword,

    #[error("Select at least one role for this user.")]
    RoleRequired,

    #[error("One or more selected roles could not be found.")]
    RoleNotFound,

    #[error("Choose a valid account status.")]
    InvalidStatus,

    #[error("You cannot change your own role assignments.")]
    CannotChangeOwnRoles,

    #[error("You cannot deactivate your own account.")]
    CannotDeactivateSelf,

    #[error("You cannot reset your own password from here.")]
    CannotResetOwnPassword,

    #[error("Your administrator password is incorrect.")]
    InvalidAdminPassword,
}

impl DomainError for UserError {
    fn code(&self) -> &'static str {
        match self {
            Self::NotFound => "USER_NOT_FOUND",
            Self::InvalidUsername => "USER_INVALID_USERNAME",
            Self::UsernameTaken => "USER_USERNAME_TAKEN",
            Self::InvalidDisplayName => "USER_INVALID_DISPLAY_NAME",
            Self::WeakPassword => "USER_WEAK_PASSWORD",
            Self::RoleRequired => "USER_ROLE_REQUIRED",
            Self::RoleNotFound => "USER_ROLE_NOT_FOUND",
            Self::InvalidStatus => "USER_INVALID_STATUS",
            Self::CannotChangeOwnRoles => "USER_CANNOT_CHANGE_OWN_ROLES",
            Self::CannotDeactivateSelf => "USER_CANNOT_DEACTIVATE_SELF",
            Self::CannotResetOwnPassword => "USER_CANNOT_RESET_OWN_PASSWORD",
            Self::InvalidAdminPassword => "USER_INVALID_ADMIN_PASSWORD",
        }
    }
}
