//! Account and role-assignment DTOs.

use serde::{Deserialize, Serialize};

#[derive(Debug, Clone, sqlx::FromRow)]
pub struct UserRow {
    pub id: String,
    pub username: String,
    pub display_name: String,
    pub status: String,
    pub must_change_password: i64,
    pub last_login_at: Option<String>,
    pub created_at: String,
    pub updated_at: String,
}

#[derive(Debug, Clone, sqlx::FromRow)]
pub struct UserRoleRow {
    pub id: String,
    pub role_id: String,
    pub role_code: String,
    pub role_name: String,
    pub association_id: String,
    pub stage_id: Option<String>,
    pub stage_name: Option<String>,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct UserRoleDto {
    pub id: String,
    pub role_id: String,
    pub role_code: String,
    pub role_name: String,
    pub association_id: String,
    pub stage_id: Option<String>,
    pub stage_name: Option<String>,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct UserDto {
    pub id: String,
    pub username: String,
    pub display_name: String,
    pub status: String,
    pub must_change_password: bool,
    pub is_current_user: bool,
    pub roles: Vec<UserRoleDto>,
    pub last_login_at: Option<String>,
    pub created_at: String,
    pub updated_at: String,
}

#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct CreateUserRequest {
    pub username: String,
    pub display_name: String,
    #[serde(default)]
    pub role_ids: Vec<String>,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct CreateUserResult {
    pub user: UserDto,
    pub temporary_password: String,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ResetPasswordResult {
    pub user: UserDto,
    pub temporary_password: String,
}

#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ResetUserPasswordRequest {
    pub user_id: String,
    pub current_password: String,
}

#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct UpdateUserRequest {
    pub display_name: String,
    pub status: String,
}

#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct SetUserRolesRequest {
    pub user_id: String,
    #[serde(default)]
    pub role_ids: Vec<String>,
}
