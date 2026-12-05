mod application;
mod commands;
mod errors;
mod features;
mod i18n;
mod infrastructure;
mod shared;
mod state;

use tauri::Manager;

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_single_instance::init(|_app, _args, _cwd| {}))
        .plugin(tauri_plugin_window_state::Builder::new().build())
        .plugin(tauri_plugin_store::Builder::new().build())
        .plugin(
            tauri_plugin_log::Builder::new()
                .level(tauri_plugin_log::log::LevelFilter::Info)
                .build(),
        )
        .plugin(tauri_plugin_shell::init())
        .plugin(tauri_plugin_fs::init())
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_opener::init())
        .setup(|app| {
            let handle = app.handle().clone();
            let default_data_dir = handle.path().app_local_data_dir()?;
            let location =
                crate::infrastructure::data_location::DataLocation::resolve(default_data_dir)?;

            tauri_plugin_log::log::info!(
                "Boda Registry starting; data directory: {}",
                location.data_dir().display()
            );

            // The SQLCipher pool is created only after the vault is created or unlocked from the
            // frontend. Startup deliberately does not open, migrate, or seed the database.
            handle.manage(crate::state::AppState::new(location));
            Ok(())
        })
        .invoke_handler(commands::register())
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
