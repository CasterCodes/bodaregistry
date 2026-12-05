//! Association identity and profile.

use serde::Serialize;

#[derive(Debug, Clone, sqlx::FromRow)]
pub struct Association {
    pub id: String,
    pub name: String,
    pub county: Option<String>,
    pub sub_county: Option<String>,
    pub phone: Option<String>,
    pub office_location: Option<String>,
    pub org_type: String,
    pub created_at: String,
    pub updated_at: String,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct AssociationDto {
    pub id: String,
    pub name: String,
    pub county: Option<String>,
    pub sub_county: Option<String>,
    pub phone: Option<String>,
    pub office_location: Option<String>,
    pub org_type: String,
    pub created_at: String,
    pub updated_at: String,
}

impl From<Association> for AssociationDto {
    fn from(value: Association) -> Self {
        Self {
            id: value.id,
            name: value.name,
            county: value.county,
            sub_county: value.sub_county,
            phone: value.phone,
            office_location: value.office_location,
            org_type: value.org_type,
            created_at: value.created_at,
            updated_at: value.updated_at,
        }
    }
}
