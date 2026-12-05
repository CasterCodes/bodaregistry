//! Association profile read model.

use sqlx::SqlitePool;

use crate::errors::AppError;
use crate::features::auth::authorization::AuthorizedActor;

use super::model::AssociationDto;

pub async fn get_for_actor(
    pool: &SqlitePool,
    actor: &AuthorizedActor,
) -> Result<AssociationDto, AppError> {
    let scope = actor.primary_scope()?;
    let association = super::repository::get_by_id(pool, &scope.association_id().to_string())
        .await?
        .ok_or(crate::features::auth::error::AuthError::Forbidden)?;

    Ok(association.into())
}
