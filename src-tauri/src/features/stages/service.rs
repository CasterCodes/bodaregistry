//! Stage read rules.

use sqlx::SqlitePool;

use crate::errors::AppError;
use crate::features::auth::authorization::AuthorizedActor;

use super::model::StageDto;

pub async fn list_for_actor(
    pool: &SqlitePool,
    actor: &AuthorizedActor,
) -> Result<Vec<StageDto>, AppError> {
    let scope = actor.primary_scope()?;
    let stages =
        super::repository::list_for_association(pool, &scope.association_id().to_string()).await?;
    Ok(stages.into_iter().map(StageDto::from).collect())
}
