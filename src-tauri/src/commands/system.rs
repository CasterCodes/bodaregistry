use serde::Serialize;

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct AppInfo {
    pub name: &'static str,
    pub version: &'static str,
    pub status: &'static str,
}

/// Scratch command used to prove the React → Rust IPC path (Phase 1).
#[tauri::command]
pub fn ping() -> AppInfo {
    tauri_plugin_log::log::info!("ping command invoked");
    AppInfo {
        name: "Boda Registry",
        version: env!("CARGO_PKG_VERSION"),
        status: "ok",
    }
}

/// Restarts the process after a data-location switch.
#[tauri::command]
pub fn restart_app(app: tauri::AppHandle) {
    tauri_plugin_log::log::info!("restart command invoked");
    app.restart();
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn ping_reports_app_identity() {
        let info = ping();
        assert_eq!(info.name, "Boda Registry");
        assert_eq!(info.status, "ok");
        assert!(!info.version.is_empty());
    }
}
