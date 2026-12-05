//! Authorization vocabulary and the verified actor context.
//!
//! Authorization is functional (permission-based), not row-level. Stage-level visibility is an
//! additional scope check performed by the owning feature. Scopes are modelled per association so
//! a user may hold different roles in different associations.

use std::collections::HashSet;

use uuid::Uuid;

use super::error::AuthError;

/// Central permission catalog. Codes are stable and stored in the `permission` table.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Hash, PartialOrd, Ord)]
pub enum Permission {
    AssociationRead,
    AssociationUpdate,
    StageRead,
    StageCreate,
    StageUpdate,
    StageArchive,
    RiderRead,
    RiderCreate,
    RiderUpdate,
    RiderArchive,
    MembershipRead,
    MembershipTransfer,
    MembershipEnd,
    MotorcycleRead,
    MotorcycleCreate,
    MotorcycleUpdate,
    MotorcycleAssign,
    WelfareRead,
    WelfareCreateCase,
    WelfareContribute,
    WelfareHandover,
    WelfareCloseCase,
    DisciplineRead,
    DisciplineCreateRule,
    DisciplineUpdateRule,
    DisciplineRecordViolation,
    FineRead,
    FineCreate,
    FineRecordPayment,
    FineAppeal,
    FineDecideAppeal,
    OfficialRead,
    OfficialAppoint,
    OfficialEndTerm,
    UserRead,
    UserCreate,
    UserUpdate,
    UserDeactivate,
    RoleRead,
    RoleManage,
    ReportRead,
    ReportExport,
    BackupCreate,
    BackupList,
    BackupRestore,
    SettingsRead,
    SettingsUpdate,
    AuditRead,
    DashboardRead,
}

impl Permission {
    /// Every permission known to the application. Sync this slice into the `permission` table.
    pub const ALL: &'static [Permission] = &[
        Self::AssociationRead,
        Self::AssociationUpdate,
        Self::StageRead,
        Self::StageCreate,
        Self::StageUpdate,
        Self::StageArchive,
        Self::RiderRead,
        Self::RiderCreate,
        Self::RiderUpdate,
        Self::RiderArchive,
        Self::MembershipRead,
        Self::MembershipTransfer,
        Self::MembershipEnd,
        Self::MotorcycleRead,
        Self::MotorcycleCreate,
        Self::MotorcycleUpdate,
        Self::MotorcycleAssign,
        Self::WelfareRead,
        Self::WelfareCreateCase,
        Self::WelfareContribute,
        Self::WelfareHandover,
        Self::WelfareCloseCase,
        Self::DisciplineRead,
        Self::DisciplineCreateRule,
        Self::DisciplineUpdateRule,
        Self::DisciplineRecordViolation,
        Self::FineRead,
        Self::FineCreate,
        Self::FineRecordPayment,
        Self::FineAppeal,
        Self::FineDecideAppeal,
        Self::OfficialRead,
        Self::OfficialAppoint,
        Self::OfficialEndTerm,
        Self::UserRead,
        Self::UserCreate,
        Self::UserUpdate,
        Self::UserDeactivate,
        Self::RoleRead,
        Self::RoleManage,
        Self::ReportRead,
        Self::ReportExport,
        Self::BackupCreate,
        Self::BackupList,
        Self::BackupRestore,
        Self::SettingsRead,
        Self::SettingsUpdate,
        Self::AuditRead,
        Self::DashboardRead,
    ];

    /// Stable, language-independent code stored in the database and returned to the frontend.
    pub const fn as_str(self) -> &'static str {
        match self {
            Self::AssociationRead => "association:read",
            Self::AssociationUpdate => "association:update",
            Self::StageRead => "stage:read",
            Self::StageCreate => "stage:create",
            Self::StageUpdate => "stage:update",
            Self::StageArchive => "stage:archive",
            Self::RiderRead => "rider:read",
            Self::RiderCreate => "rider:create",
            Self::RiderUpdate => "rider:update",
            Self::RiderArchive => "rider:archive",
            Self::MembershipRead => "membership:read",
            Self::MembershipTransfer => "membership:transfer",
            Self::MembershipEnd => "membership:end",
            Self::MotorcycleRead => "motorcycle:read",
            Self::MotorcycleCreate => "motorcycle:create",
            Self::MotorcycleUpdate => "motorcycle:update",
            Self::MotorcycleAssign => "motorcycle:assign",
            Self::WelfareRead => "welfare:read",
            Self::WelfareCreateCase => "welfare:create_case",
            Self::WelfareContribute => "welfare:contribute",
            Self::WelfareHandover => "welfare:handover",
            Self::WelfareCloseCase => "welfare:close_case",
            Self::DisciplineRead => "discipline:read",
            Self::DisciplineCreateRule => "discipline:create_rule",
            Self::DisciplineUpdateRule => "discipline:update_rule",
            Self::DisciplineRecordViolation => "discipline:record_violation",
            Self::FineRead => "fine:read",
            Self::FineCreate => "fine:create",
            Self::FineRecordPayment => "fine:record_payment",
            Self::FineAppeal => "fine:appeal",
            Self::FineDecideAppeal => "fine:decide_appeal",
            Self::OfficialRead => "official:read",
            Self::OfficialAppoint => "official:appoint",
            Self::OfficialEndTerm => "official:end_term",
            Self::UserRead => "user:read",
            Self::UserCreate => "user:create",
            Self::UserUpdate => "user:update",
            Self::UserDeactivate => "user:deactivate",
            Self::RoleRead => "role:read",
            Self::RoleManage => "role:manage",
            Self::ReportRead => "report:read",
            Self::ReportExport => "report:export",
            Self::BackupCreate => "backup:create",
            Self::BackupList => "backup:list",
            Self::BackupRestore => "backup:restore",
            Self::SettingsRead => "settings:read",
            Self::SettingsUpdate => "settings:update",
            Self::AuditRead => "audit:read",
            Self::DashboardRead => "dashboard:read",
        }
    }

    pub fn from_code(code: &str) -> Option<Self> {
        Self::ALL
            .iter()
            .copied()
            .find(|permission| permission.as_str() == code)
    }
}

/// Verified access to one association, optionally narrowed to one stage.
#[derive(Debug, Clone)]
pub struct AssociationAccess {
    association_id: Uuid,
    stage_id: Option<Uuid>,
    permissions: HashSet<Permission>,
}

impl AssociationAccess {
    /// Only the auth feature may construct a verified scope.
    pub(super) fn new(
        association_id: Uuid,
        stage_id: Option<Uuid>,
        permissions: HashSet<Permission>,
    ) -> Self {
        Self {
            association_id,
            stage_id,
            permissions,
        }
    }

    pub fn association_id(&self) -> Uuid {
        self.association_id
    }

    pub fn stage_id(&self) -> Option<Uuid> {
        self.stage_id
    }

    pub fn has(&self, permission: Permission) -> bool {
        self.permissions.contains(&permission)
    }

    pub fn permissions(&self) -> &HashSet<Permission> {
        &self.permissions
    }
}

/// An authenticated user with one or more verified association scopes.
///
/// Services accept this type instead of individual user/association fields so protected operations
/// cannot be called without passing through authorization. Fields are private and only the auth
/// feature can construct the value.
#[derive(Debug, Clone)]
pub struct AuthorizedActor {
    user_id: Uuid,
    scopes: Vec<AssociationAccess>,
}

impl AuthorizedActor {
    /// Only the auth feature may construct a verified actor.
    pub(super) fn new(user_id: Uuid, scopes: Vec<AssociationAccess>) -> Self {
        Self { user_id, scopes }
    }

    pub fn user_id(&self) -> Uuid {
        self.user_id
    }

    pub fn scopes(&self) -> &[AssociationAccess] {
        &self.scopes
    }

    /// First association scope, used by single-association commands during the initial phases.
    pub fn primary_scope(&self) -> Result<&AssociationAccess, AuthError> {
        self.scopes.first().ok_or(AuthError::Forbidden)
    }

    pub fn scope(&self, association_id: Uuid) -> Result<&AssociationAccess, AuthError> {
        self.scopes
            .iter()
            .find(|scope| scope.association_id() == association_id)
            .ok_or(AuthError::Forbidden)
    }

    pub fn can(&self, association_id: Uuid, permission: Permission) -> bool {
        self.scopes
            .iter()
            .filter(|scope| scope.association_id() == association_id)
            .any(|scope| scope.has(permission))
    }

    pub fn require(
        &self,
        association_id: Uuid,
        permission: Permission,
    ) -> Result<&AssociationAccess, AuthError> {
        self.scopes
            .iter()
            .find(|scope| scope.association_id() == association_id && scope.has(permission))
            .ok_or(AuthError::Forbidden)
    }
}

// Phase 3 adds `authorize(state, association_id, permission) -> Result<AuthorizedActor, AuthError>`
// which verifies the session, loads roles/permissions from the database, and builds scopes.

#[cfg(test)]
mod tests {
    use std::collections::HashSet;

    use super::*;

    fn actor_with(scopes: Vec<AssociationAccess>) -> AuthorizedActor {
        AuthorizedActor::new(Uuid::new_v4(), scopes)
    }

    #[test]
    fn permission_codes_are_unique() {
        let mut seen = HashSet::new();
        for permission in Permission::ALL {
            assert!(
                seen.insert(permission.as_str()),
                "duplicate permission code: {}",
                permission.as_str()
            );
        }
    }

    #[test]
    fn permission_codes_round_trip() {
        for permission in Permission::ALL {
            assert_eq!(
                Permission::from_code(permission.as_str()),
                Some(*permission)
            );
        }
    }

    #[test]
    fn actor_checks_permission_within_scope() {
        let association = Uuid::new_v4();
        let actor = actor_with(vec![AssociationAccess::new(
            association,
            None,
            HashSet::from([Permission::RiderCreate]),
        )]);

        assert!(actor.can(association, Permission::RiderCreate));
        assert!(!actor.can(association, Permission::RiderArchive));
        assert!(actor.require(association, Permission::RiderCreate).is_ok());
        assert!(matches!(
            actor.require(association, Permission::RiderArchive),
            Err(AuthError::Forbidden)
        ));
    }

    #[test]
    fn actor_supports_multiple_association_scopes() {
        let first = Uuid::new_v4();
        let second = Uuid::new_v4();
        let actor = actor_with(vec![
            AssociationAccess::new(first, None, HashSet::from([Permission::RiderRead])),
            AssociationAccess::new(second, None, HashSet::from([Permission::RiderCreate])),
        ]);

        assert!(actor.can(first, Permission::RiderRead));
        assert!(!actor.can(first, Permission::RiderCreate));
        assert!(actor.can(second, Permission::RiderCreate));
        assert!(actor.scope(Uuid::new_v4()).is_err());
    }
}
