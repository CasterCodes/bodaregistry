//! First-time setup transaction.
//!
//! Creates the association, its initial stages, the first administrator, the admin role assignment,
//! settings, and an audit row atomically. Setup may run only once.

use std::collections::HashSet;

use serde::Deserialize;
use sqlx::SqlitePool;
use uuid::Uuid;

use crate::errors::{AppError, DomainError};
use crate::features::associations::model::AssociationDto;
use crate::features::associations::repository as associations;
use crate::features::auth::error::AuthError;
use crate::features::auth::password;
use crate::features::auth::repository as auth_repository;
use crate::features::auth::service::normalize_username;
use crate::features::settings::model::{AssociationSettings, BackupPrefs, DisciplineRule};
use crate::features::settings::repository as settings;
use crate::features::stages::model::StageDto;
use crate::features::stages::repository as stages;
use crate::shared::time::now_rfc3339;
use crate::shared::validation::normalize_name;

const MAX_STAGES: usize = 100;
const MIN_PASSWORD_CHARS: usize = 8;

#[derive(Debug, thiserror::Error)]
pub enum SetupError {
    #[error("Enter the association name.")]
    AssociationNameRequired,

    #[error("Select a county.")]
    CountyRequired,

    #[error("Enter the association contact phone.")]
    PhoneRequired,

    #[error("Enter the administrator's full name.")]
    AdminNameRequired,

    #[error(
        "Usernames must be 3-32 characters using letters, numbers, dots, dashes or underscores."
    )]
    InvalidUsername,

    #[error("Choose a password of at least 8 characters.")]
    WeakPassword,

    #[error("Stage names cannot be blank.")]
    InvalidStageName,

    #[error("That stage name is repeated.")]
    DuplicateStage,

    #[error("Each rule needs a name and a non-negative amount.")]
    InvalidRule,

    #[error("Choose a valid organization type.")]
    InvalidOrganizationType,

    #[error("Choose a valid backup preference.")]
    InvalidBackupLocation,

    #[error("Too many stages were supplied.")]
    TooManyStages,
}

impl DomainError for SetupError {
    fn code(&self) -> &'static str {
        match self {
            Self::AssociationNameRequired => "SETUP_ASSOCIATION_NAME_REQUIRED",
            Self::CountyRequired => "SETUP_COUNTY_REQUIRED",
            Self::PhoneRequired => "SETUP_PHONE_REQUIRED",
            Self::AdminNameRequired => "SETUP_ADMIN_NAME_REQUIRED",
            Self::InvalidUsername => "SETUP_INVALID_USERNAME",
            Self::WeakPassword => "SETUP_WEAK_PASSWORD",
            Self::InvalidStageName => "SETUP_INVALID_STAGE_NAME",
            Self::DuplicateStage => "SETUP_DUPLICATE_STAGE",
            Self::InvalidRule => "SETUP_INVALID_RULE",
            Self::InvalidOrganizationType => "SETUP_INVALID_ORGANIZATION_TYPE",
            Self::InvalidBackupLocation => "SETUP_INVALID_BACKUP_LOCATION",
            Self::TooManyStages => "SETUP_TOO_MANY_STAGES",
        }
    }
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct CompleteSetupRequest {
    pub organization: SetupOrganization,
    pub admin: SetupAdmin,
    #[serde(default)]
    pub stages: Vec<String>,
    #[serde(default)]
    pub rules: Vec<SetupRule>,
    #[serde(default)]
    pub backup_prefs: BackupPrefs,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct SetupOrganization {
    pub name: String,
    pub county: String,
    pub sub_county: Option<String>,
    pub phone: String,
    pub office_location: Option<String>,
    pub org_type: Option<String>,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct SetupAdmin {
    pub full_name: String,
    pub username: String,
    pub password: String,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct SetupRule {
    pub name: String,
    pub amount: i64,
}

#[derive(Debug)]
pub struct SetupOutcome {
    pub user_id: String,
    pub association: AssociationDto,
    pub stages: Vec<StageDto>,
}

pub async fn complete_setup(
    pool: &SqlitePool,
    request: CompleteSetupRequest,
) -> Result<SetupOutcome, AppError> {
    let association_name = normalize_name(&request.organization.name);
    if association_name.is_empty() {
        return Err(SetupError::AssociationNameRequired.into());
    }

    let county = normalize_name(&request.organization.county);
    if county.is_empty() {
        return Err(SetupError::CountyRequired.into());
    }

    let phone = request.organization.phone.trim().to_owned();
    if phone.is_empty() {
        return Err(SetupError::PhoneRequired.into());
    }

    let sub_county = optional_text(request.organization.sub_county);
    let office_location = optional_text(request.organization.office_location);
    let org_type = request
        .organization
        .org_type
        .as_deref()
        .unwrap_or("new")
        .to_owned();
    if !matches!(org_type.as_str(), "new" | "existing" | "stage") {
        return Err(SetupError::InvalidOrganizationType.into());
    }

    let full_name = normalize_name(&request.admin.full_name);
    if full_name.is_empty() {
        return Err(SetupError::AdminNameRequired.into());
    }

    let username = normalize_username(&request.admin.username);
    if !valid_username(&username) {
        return Err(SetupError::InvalidUsername.into());
    }

    if request.admin.password.chars().count() < MIN_PASSWORD_CHARS {
        return Err(SetupError::WeakPassword.into());
    }

    if request.stages.len() > MAX_STAGES {
        return Err(SetupError::TooManyStages.into());
    }

    let mut stage_names = Vec::with_capacity(request.stages.len());
    let mut seen_stages = HashSet::new();
    for name in request.stages {
        let name = normalize_name(&name);
        if name.is_empty() {
            return Err(SetupError::InvalidStageName.into());
        }
        if !seen_stages.insert(name.to_lowercase()) {
            return Err(SetupError::DuplicateStage.into());
        }
        stage_names.push(name);
    }

    let mut rules = Vec::with_capacity(request.rules.len());
    for rule in request.rules {
        let name = normalize_name(&rule.name);
        if name.is_empty() || rule.amount < 0 {
            return Err(SetupError::InvalidRule.into());
        }
        rules.push(DisciplineRule {
            id: Uuid::new_v4().to_string(),
            name,
            amount: rule.amount,
        });
    }

    let backup_prefs = request.backup_prefs;
    if !matches!(
        backup_prefs.location.as_str(),
        "computer" | "usb" | "network"
    ) {
        return Err(SetupError::InvalidBackupLocation.into());
    }
    let settings_value = AssociationSettings {
        rules,
        backup_prefs,
    };

    let password = request.admin.password;
    let password_hash = tokio::task::spawn_blocking(move || password::hash(&password))
        .await
        .map_err(|error| AppError::internal(format!("password hashing task: {error}")))?
        .map_err(|error| AppError::internal(format!("password hashing: {error}")))?;

    let mut tx = pool.begin().await?;

    let already_setup: Option<i64> = sqlx::query_scalar("SELECT 1 FROM association LIMIT 1")
        .fetch_optional(&mut *tx)
        .await?;
    if already_setup.is_some() {
        return Err(AuthError::SetupComplete.into());
    }

    let association_id = Uuid::new_v4().to_string();
    let user_id = Uuid::new_v4().to_string();
    let now = now_rfc3339();

    associations::insert(
        &mut *tx,
        &association_id,
        &association_name,
        Some(&county),
        sub_county.as_deref(),
        Some(&phone),
        office_location.as_deref(),
        &org_type,
        &now,
    )
    .await?;

    let mut stage_dtos = Vec::with_capacity(stage_names.len());
    for name in stage_names {
        let stage_id = Uuid::new_v4().to_string();
        stages::insert(&mut *tx, &stage_id, &association_id, &name, &now).await?;
        stage_dtos.push(StageDto {
            id: stage_id,
            association_id: association_id.clone(),
            name,
            created_at: now.clone(),
            updated_at: now.clone(),
        });
    }

    auth_repository::insert_user(
        &mut *tx,
        &user_id,
        &username,
        &password_hash,
        &full_name,
        &now,
    )
    .await?;

    let admin_role_id = auth_repository::ensure_admin_role(&mut *tx).await?;
    auth_repository::assign_role(&mut *tx, &user_id, &admin_role_id, &association_id, &now).await?;

    let rules_json = serde_json::to_string(&settings_value.rules)
        .map_err(|error| AppError::internal(format!("serialize rules: {error}")))?;
    let backup_prefs_json = serde_json::to_string(&settings_value.backup_prefs)
        .map_err(|error| AppError::internal(format!("serialize backup preferences: {error}")))?;
    settings::upsert(
        &mut *tx,
        &association_id,
        &rules_json,
        &backup_prefs_json,
        &now,
    )
    .await?;

    sqlx::query(
        "INSERT INTO audit_log
           (id, association_id, actor_user_id, action, entity_type, entity_id, payload_json, created_at)
         VALUES (?, ?, ?, 'setup.completed', 'association', ?, NULL, ?)",
    )
    .bind(Uuid::new_v4().to_string())
    .bind(&association_id)
    .bind(&user_id)
    .bind(&association_id)
    .bind(&now)
    .execute(&mut *tx)
    .await?;

    tx.commit().await?;

    Ok(SetupOutcome {
        user_id,
        association: AssociationDto {
            id: association_id,
            name: association_name,
            county: Some(county),
            sub_county,
            phone: Some(phone),
            office_location,
            org_type,
            created_at: now.clone(),
            updated_at: now,
        },
        stages: stage_dtos,
    })
}

fn optional_text(value: Option<String>) -> Option<String> {
    value
        .map(|value| value.trim().to_owned())
        .filter(|value| !value.is_empty())
}

fn valid_username(username: &str) -> bool {
    let length = username.chars().count();
    if !(3..=32).contains(&length) {
        return false;
    }

    username
        .chars()
        .all(|character| character.is_ascii_alphanumeric() || matches!(character, '.' | '-' | '_'))
}

#[cfg(test)]
mod tests {
    use sqlx::SqlitePool;
    use tempfile::{tempdir, TempDir};

    use super::*;
    use crate::features::auth::model::LoginRequest;
    use crate::features::auth::repository::{sync_builtin_roles, sync_permissions};
    use crate::features::auth::service;
    use crate::features::settings::model::BackupPrefs;
    use crate::infrastructure::database::{connect, run};

    async fn test_pool() -> (TempDir, SqlitePool) {
        let dir = tempdir().expect("temp dir");
        let pool = connect(dir.path()).await.expect("connect");
        run(&pool).await.expect("migrations");
        sync_permissions(&pool).await.expect("permissions");
        sync_builtin_roles(&pool).await.expect("roles");
        (dir, pool)
    }

    fn request(password: &str) -> CompleteSetupRequest {
        CompleteSetupRequest {
            organization: SetupOrganization {
                name: "  Kisumu   Boda Association ".to_owned(),
                county: "Kisumu".to_owned(),
                sub_county: Some("Kisumu Central".to_owned()),
                phone: "0712 345 678".to_owned(),
                office_location: Some("Main stage".to_owned()),
                org_type: Some("new".to_owned()),
            },
            admin: SetupAdmin {
                full_name: "  John   Kamau ".to_owned(),
                username: " Admin ".to_owned(),
                password: password.to_owned(),
            },
            stages: vec!["Kondele".to_owned(), "  Bus Station ".to_owned()],
            rules: vec![SetupRule {
                name: "Missing meeting".to_owned(),
                amount: 500,
            }],
            backup_prefs: BackupPrefs::default(),
        }
    }

    #[tokio::test]
    async fn setup_creates_admin_and_login_session() {
        let (_dir, pool) = test_pool().await;
        assert!(!service::setup_status(&pool).await.expect("status").complete);

        let outcome = complete_setup(&pool, request("password123"))
            .await
            .expect("setup");
        assert_eq!(outcome.association.name, "Kisumu Boda Association");
        assert_eq!(outcome.stages.len(), 2);
        assert_eq!(outcome.stages[0].name, "Kondele");
        assert!(service::setup_status(&pool).await.expect("status").complete);

        let hash: String =
            sqlx::query_scalar("SELECT password_hash FROM app_user WHERE username = 'admin'")
                .fetch_one(&pool)
                .await
                .expect("password hash");
        assert!(hash.starts_with("$argon2id$"));
        assert_ne!(hash, "password123");

        let (_actor, session) = service::login(
            &pool,
            LoginRequest {
                username: " ADMIN ".to_owned(),
                password: "password123".to_owned(),
            },
        )
        .await
        .expect("login");

        assert_eq!(session.user.username, "admin");
        assert_eq!(session.association.name, "Kisumu Boda Association");
        assert!(session.permissions.contains(&"rider:read".to_owned()));
        assert!(session.permissions.contains(&"settings:update".to_owned()));
    }

    #[tokio::test]
    async fn wrong_password_and_second_setup_are_rejected() {
        let (_dir, pool) = test_pool().await;
        complete_setup(&pool, request("password123"))
            .await
            .expect("setup");

        let wrong = service::login(
            &pool,
            LoginRequest {
                username: "admin".to_owned(),
                password: "wrong-password".to_owned(),
            },
        )
        .await;

        assert!(matches!(
            wrong,
            Err(AppError::Auth(AuthError::InvalidCredentials))
        ));

        let second = complete_setup(&pool, request("password456")).await;
        assert!(matches!(
            second,
            Err(AppError::Auth(AuthError::SetupComplete))
        ));
    }

    #[tokio::test]
    async fn setup_is_unavailable_until_first_use() {
        let (_dir, pool) = test_pool().await;

        let result = service::login(
            &pool,
            LoginRequest {
                username: "admin".to_owned(),
                password: "password123".to_owned(),
            },
        )
        .await;

        assert!(matches!(
            result,
            Err(AppError::Auth(AuthError::SetupRequired))
        ));
    }

    #[tokio::test]
    async fn weak_password_is_rejected_before_writing() {
        let (_dir, pool) = test_pool().await;

        let result = complete_setup(&pool, request("short")).await;
        assert!(matches!(
            result,
            Err(AppError::Setup(SetupError::WeakPassword))
        ));

        let count: i64 = sqlx::query_scalar("SELECT COUNT(*) FROM association")
            .fetch_one(&pool)
            .await
            .expect("count");
        assert_eq!(count, 0);
    }

    #[tokio::test]
    async fn inactive_account_cannot_login() {
        let (_dir, pool) = test_pool().await;
        complete_setup(&pool, request("password123"))
            .await
            .expect("setup");

        sqlx::query("UPDATE app_user SET status = 'inactive' WHERE username = 'admin'")
            .execute(&pool)
            .await
            .expect("deactivate");

        let result = service::login(
            &pool,
            LoginRequest {
                username: "admin".to_owned(),
                password: "password123".to_owned(),
            },
        )
        .await;

        assert!(matches!(
            result,
            Err(AppError::Auth(AuthError::AccountInactive))
        ));
    }

    #[tokio::test]
    async fn setup_rules_round_trip_through_settings() {
        let (_dir, pool) = test_pool().await;
        complete_setup(&pool, request("password123"))
            .await
            .expect("setup");

        let (actor, _session) = service::login(
            &pool,
            LoginRequest {
                username: "admin".to_owned(),
                password: "password123".to_owned(),
            },
        )
        .await
        .expect("login");

        let settings = crate::features::settings::service::get_for_actor(&pool, &actor)
            .await
            .expect("settings");
        assert_eq!(settings.rules.len(), 1);
        assert_eq!(settings.rules[0].name, "Missing meeting");
        assert_eq!(settings.rules[0].amount, 500);
        assert_eq!(settings.backup_prefs, BackupPrefs::default());
    }
}
