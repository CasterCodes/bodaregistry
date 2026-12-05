//! Association settings stored as JSON in the `settings` table.

use serde::{Deserialize, Serialize};

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct DisciplineRule {
    pub id: String,
    pub name: String,
    /// Whole Kenyan shillings. Discipline migration will move this into its own table.
    pub amount: i64,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct BackupPrefs {
    pub location: String,
    pub remind: bool,
    pub show_status: bool,
}

impl Default for BackupPrefs {
    fn default() -> Self {
        Self {
            location: "computer".to_owned(),
            remind: true,
            show_status: true,
        }
    }
}

#[derive(Debug, Clone, Serialize, Deserialize, Default, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct AssociationSettings {
    #[serde(default)]
    pub rules: Vec<DisciplineRule>,
    #[serde(default)]
    pub backup_prefs: BackupPrefs,
}
