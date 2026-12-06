//! Role administration failures.

use crate::errors::DomainError;

#[derive(Debug, thiserror::Error)]
pub enum RoleError {
    #[error("Enter a role name.")]
    InvalidName,

    #[error("The role description is too long.")]
    InvalidDescription,

    #[error("That role could not be found.")]
    NotFound,

    #[error("Built-in roles cannot be changed or deleted.")]
    BuiltinProtected,

    #[error("This role is assigned to one or more users and cannot be deleted.")]
    InUse,

    #[error("One or more permissions are not recognized.")]
    UnknownPermission,
}

impl DomainError for RoleError {
    fn code(&self) -> &'static str {
        match self {
            Self::InvalidName => "ROLE_INVALID_NAME",
            Self::InvalidDescription => "ROLE_INVALID_DESCRIPTION",
            Self::NotFound => "ROLE_NOT_FOUND",
            Self::BuiltinProtected => "ROLE_BUILTIN_PROTECTED",
            Self::InUse => "ROLE_IN_USE",
            Self::UnknownPermission => "ROLE_UNKNOWN_PERMISSION",
        }
    }
}
