use serde::{Deserialize, Serialize};

/// Read-only facts about the active database and its data directories.
#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct StorageInfo {
    pub database_path: String,
    pub database_exists: bool,
    pub database_size_bytes: u64,
    pub wal_size_bytes: u64,
    pub shm_size_bytes: u64,
    pub modified_at: Option<String>,
    pub data_directory: String,
    pub default_directory: String,
    pub location_file: String,
    pub location_file_exists: bool,
    pub is_custom: bool,
    pub sqlite_version: String,
    pub journal_mode: String,
    pub page_size: i64,
    pub page_count: i64,
    pub freelist_count: i64,
    pub table_count: i64,
    pub migration_count: i64,
    pub latest_migration: Option<String>,
    pub association_count: i64,
    pub user_count: i64,
    pub stage_count: i64,
    pub audit_count: i64,
}

#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct SwitchDataLocationRequest {
    pub target_directory: String,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct SwitchDataLocationResult {
    pub data_directory: String,
    pub database_path: String,
    pub restart_required: bool,
    pub backup_path: Option<String>,
}
