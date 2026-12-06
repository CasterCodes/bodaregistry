//! Tauri command boundary.
//!
//! Rules:
//! - Commands are thin: deserialize -> authorize -> call a feature/workflow service -> return.
//! - This is the only module that may use `#[tauri::command]`, `tauri::State`, or `AppHandle`.
//! - Feature modules never import this layer.

#![allow(dead_code)] // command modules are filled in phase by phase

pub mod associations;
pub mod audit;
pub mod auth;
pub mod backups;
pub mod dashboard;
pub mod discipline;
pub mod fines;
pub mod memberships;
pub mod motorcycles;
pub mod officials;
pub mod organizational_units;
pub mod reports;
pub mod riders;
pub mod roles;
pub mod settings;
pub mod stages;
pub mod storage;
pub mod system;
pub mod users;
pub mod vault;
pub mod welfare;

/// Single registration point for every exposed IPC command.
pub fn register() -> impl Fn(tauri::ipc::Invoke) -> bool + Send + Sync + 'static {
    tauri::generate_handler![
        system::ping,
        auth::get_setup_status,
        auth::complete_setup,
        auth::login,
        auth::change_password,
        auth::logout,
        auth::get_current_user,
        roles::list_roles,
        roles::list_permissions,
        roles::create_role,
        roles::update_role,
        roles::delete_role,
        users::list_users,
        users::create_user,
        users::update_user,
        users::deactivate_user,
        users::reset_user_password,
        users::set_user_roles,
        vault::get_vault_status,
        vault::create_vault,
        vault::protect_existing_vault,
        vault::unlock_vault,
        vault::lock_vault,
        associations::get_association,
        stages::list_stages,
        settings::get_settings,
        settings::update_settings,
        storage::get_storage_info,
        storage::switch_data_location,
        system::restart_app,
    ]
}
