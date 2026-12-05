//! Stage records created during setup and managed in Phase 4.

use serde::Serialize;

#[derive(Debug, Clone, sqlx::FromRow)]
pub struct StageRecord {
    pub id: String,
    pub association_id: String,
    pub name: String,
    pub created_at: String,
    pub updated_at: String,
}

impl From<StageRecord> for StageDto {
    fn from(value: StageRecord) -> Self {
        Self {
            id: value.id,
            association_id: value.association_id,
            name: value.name,
            created_at: value.created_at,
            updated_at: value.updated_at,
        }
    }
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct StageDto {
    pub id: String,
    pub association_id: String,
    pub name: String,
    pub created_at: String,
    pub updated_at: String,
}
