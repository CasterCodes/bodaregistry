//! Association settings read/write rules.

use sqlx::SqlitePool;

use crate::errors::AppError;
use crate::features::auth::authorization::AuthorizedActor;
use crate::shared::time::now_rfc3339;

use super::model::AssociationSettings;

pub async fn get_for_actor(
    pool: &SqlitePool,
    actor: &AuthorizedActor,
) -> Result<AssociationSettings, AppError> {
    let scope = actor.primary_scope()?;
    let association_id = scope.association_id().to_string();
    let raw = super::repository::get_raw(pool, &association_id).await?;

    let Some((rules_json, backup_prefs_json)) = raw else {
        return Ok(AssociationSettings::default());
    };

    let mut settings = AssociationSettings::default();
    if let Some(json) = rules_json {
        settings.rules = serde_json::from_str(&json)
            .map_err(|error| AppError::internal(format!("invalid rules_json: {error}")))?;
    }
    if let Some(json) = backup_prefs_json {
        settings.backup_prefs = serde_json::from_str(&json)
            .map_err(|error| AppError::internal(format!("invalid backup_prefs_json: {error}")))?;
    }

    Ok(settings)
}

pub async fn save_for_actor(
    pool: &SqlitePool,
    actor: &AuthorizedActor,
    settings: &AssociationSettings,
) -> Result<AssociationSettings, AppError> {
    let scope = actor.primary_scope()?;
    let association_id = scope.association_id().to_string();

    if settings
        .rules
        .iter()
        .any(|rule| rule.name.trim().is_empty() || rule.amount < 0)
    {
        return Err(AppError::internal("invalid discipline rule"));
    }

    let rules_json = serde_json::to_string(&settings.rules)
        .map_err(|error| AppError::internal(format!("serialize rules: {error}")))?;
    let backup_prefs_json = serde_json::to_string(&settings.backup_prefs)
        .map_err(|error| AppError::internal(format!("serialize backup preferences: {error}")))?;

    let mut tx = pool.begin().await?;
    super::repository::upsert(
        &mut *tx,
        &association_id,
        &rules_json,
        &backup_prefs_json,
        &now_rfc3339(),
    )
    .await?;
    tx.commit().await?;

    Ok(settings.clone())
}
