//! Resolves where the database (and later backups) live.
//!
//! The default is Tauri's **local** app-data directory:
//! `%LOCALAPPDATA%\com.bodaregistry.desktop` on Windows. A small pointer file in that fixed
//! directory can redirect the database to a user-chosen absolute folder. The pointer stays in the
//! default directory so the app can always find a custom location on the next start.
//!
//! The settings UI writes the pointer through [`DataLocation::switch_to`]; this module is the
//! single place that knows how to read, validate, and update it.

use std::fs;
use std::io::ErrorKind;
use std::path::{Path, PathBuf};

use serde::{Deserialize, Serialize};
use thiserror::Error;

/// Pointer file inside the default app-data directory.
pub const LOCATION_FILE: &str = "data-location.json";

#[derive(Debug, Error)]
pub enum DataLocationError {
    #[error("could not access the application data directory: {0}")]
    Io(#[from] std::io::Error),

    #[error("could not read the data location file {path}: {source}")]
    InvalidLocationFile {
        path: PathBuf,
        source: serde_json::Error,
    },

    #[error("could not write the data location file {path}: {source}")]
    SerializeLocationFile {
        path: PathBuf,
        source: serde_json::Error,
    },

    #[error("the configured data directory must be an absolute path: {0}")]
    RelativeDirectory(PathBuf),

    #[error("the configured data directory does not exist: {0}")]
    MissingDirectory(PathBuf),

    #[error("the configured data path is not a directory: {0}")]
    NotDirectory(PathBuf),

    #[error("the configured data directory is not writable: {0}")]
    NotWritable(PathBuf),
}

#[derive(Debug, Deserialize, Serialize)]
#[serde(rename_all = "camelCase")]
struct LocationFile {
    data_directory: PathBuf,
}

/// The default and effective data directories for this installation.
#[derive(Debug, Clone)]
pub struct DataLocation {
    default_dir: PathBuf,
    data_dir: PathBuf,
}

impl DataLocation {
    /// Resolves the effective data directory from `default_dir` and its optional pointer file.
    ///
    /// The default directory is created if missing. A custom directory is **not** created
    /// automatically: a missing custom path is an error so the app never silently starts with an
    /// empty database.
    pub fn resolve(default_dir: PathBuf) -> Result<Self, DataLocationError> {
        fs::create_dir_all(&default_dir)?;
        validate_writable(&default_dir)?;

        let location_path = default_dir.join(LOCATION_FILE);
        let data_dir = match fs::read_to_string(&location_path) {
            Ok(contents) => {
                let location: LocationFile = serde_json::from_str(&contents).map_err(|source| {
                    DataLocationError::InvalidLocationFile {
                        path: location_path,
                        source,
                    }
                })?;
                validate_custom(&location.data_directory)?;
                location.data_directory
            }
            Err(error) if error.kind() == ErrorKind::NotFound => default_dir.clone(),
            Err(error) => return Err(DataLocationError::Io(error)),
        };

        Ok(Self {
            default_dir,
            data_dir,
        })
    }

    /// Fixed directory for the pointer/config/log files.
    pub fn default_dir(&self) -> &Path {
        &self.default_dir
    }

    /// Directory containing `boda-registry.db`.
    pub fn data_dir(&self) -> &Path {
        &self.data_dir
    }

    /// Whether the effective data directory differs from the default directory.
    pub fn is_custom(&self) -> bool {
        self.data_dir != self.default_dir
    }

    /// Full path to the location pointer file.
    pub fn location_file(&self) -> PathBuf {
        self.default_dir.join(LOCATION_FILE)
    }

    /// Validates a directory that the user wants to use for application data.
    pub fn validate_target(target: &Path) -> Result<(), DataLocationError> {
        validate_custom(target)
    }

    /// Points future application starts at `target`.
    ///
    /// Passing the default directory removes the pointer file. The caller is responsible for
    /// copying any existing database into `target` before calling this.
    pub fn switch_to(&self, target: &Path) -> Result<(), DataLocationError> {
        validate_custom(target)?;

        if paths_match(target, &self.default_dir) {
            clear_location_file(&self.location_file())
        } else {
            write_location_file(&self.location_file(), target)
        }
    }
}

fn paths_match(left: &Path, right: &Path) -> bool {
    match (fs::canonicalize(left), fs::canonicalize(right)) {
        (Ok(left), Ok(right)) => left == right,
        _ => left == right,
    }
}

fn write_location_file(path: &Path, target: &Path) -> Result<(), DataLocationError> {
    let contents = serde_json::to_string_pretty(&LocationFile {
        data_directory: target.to_owned(),
    })
    .map_err(|source| DataLocationError::SerializeLocationFile {
        path: path.to_owned(),
        source,
    })?;

    let temp_path = path.with_file_name(format!(".{LOCATION_FILE}.{}.tmp", uuid::Uuid::new_v4()));
    fs::write(&temp_path, contents)?;

    if let Err(error) = remove_if_exists(path) {
        let _ = fs::remove_file(&temp_path);
        return Err(error.into());
    }

    if let Err(error) = fs::rename(&temp_path, path) {
        let _ = fs::remove_file(&temp_path);
        return Err(error.into());
    }

    Ok(())
}

fn clear_location_file(path: &Path) -> Result<(), DataLocationError> {
    remove_if_exists(path).map_err(DataLocationError::from)
}

fn remove_if_exists(path: &Path) -> std::io::Result<()> {
    match fs::remove_file(path) {
        Ok(()) => Ok(()),
        Err(error) if error.kind() == ErrorKind::NotFound => Ok(()),
        Err(error) => Err(error),
    }
}

fn validate_custom(path: &Path) -> Result<(), DataLocationError> {
    if !path.is_absolute() {
        return Err(DataLocationError::RelativeDirectory(path.to_owned()));
    }

    let metadata = fs::metadata(path).map_err(|error| {
        if error.kind() == ErrorKind::NotFound {
            DataLocationError::MissingDirectory(path.to_owned())
        } else {
            DataLocationError::Io(error)
        }
    })?;

    if !metadata.is_dir() {
        return Err(DataLocationError::NotDirectory(path.to_owned()));
    }

    validate_writable(path)
}

fn validate_writable(path: &Path) -> Result<(), DataLocationError> {
    let probe = path.join(format!(".bodaregistry-write-test-{}", uuid::Uuid::new_v4()));

    match fs::OpenOptions::new()
        .write(true)
        .create_new(true)
        .open(&probe)
    {
        Ok(_) => {
            let _ = fs::remove_file(&probe);
            Ok(())
        }
        Err(_) => Err(DataLocationError::NotWritable(path.to_owned())),
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    use tempfile::tempdir;

    #[test]
    fn defaults_to_the_local_app_data_directory() {
        let root = tempdir().expect("temp dir");
        let default_dir = root.path().join("app-data");

        let location = DataLocation::resolve(default_dir.clone()).expect("resolve");

        assert!(default_dir.is_dir());
        assert_eq!(location.default_dir(), default_dir);
        assert_eq!(location.data_dir(), default_dir);
        assert_eq!(location.location_file(), default_dir.join(LOCATION_FILE));
    }

    #[test]
    fn uses_an_absolute_custom_directory() {
        let root = tempdir().expect("temp dir");
        let default_dir = root.path().join("app-data");
        let custom_dir = root.path().join("custom-data");
        fs::create_dir_all(&default_dir).expect("default dir");
        fs::create_dir_all(&custom_dir).expect("custom dir");

        let pointer = LocationFile {
            data_directory: custom_dir.clone(),
        };
        fs::write(
            default_dir.join(LOCATION_FILE),
            serde_json::to_string(&pointer).expect("serialize"),
        )
        .expect("write pointer");

        let location = DataLocation::resolve(default_dir.clone()).expect("resolve");

        assert_eq!(location.default_dir(), default_dir);
        assert_eq!(location.data_dir(), custom_dir);
    }

    #[test]
    fn missing_custom_directory_is_an_error_and_is_not_created() {
        let root = tempdir().expect("temp dir");
        let default_dir = root.path().join("app-data");
        let missing_dir = root.path().join("missing-data");
        fs::create_dir_all(&default_dir).expect("default dir");

        let pointer = LocationFile {
            data_directory: missing_dir.clone(),
        };
        fs::write(
            default_dir.join(LOCATION_FILE),
            serde_json::to_string(&pointer).expect("serialize"),
        )
        .expect("write pointer");

        let result = DataLocation::resolve(default_dir);

        assert!(matches!(
            result,
            Err(DataLocationError::MissingDirectory(_))
        ));
        assert!(!missing_dir.exists());
    }

    #[test]
    fn switch_to_writes_and_clears_the_pointer_file() {
        let root = tempdir().expect("temp dir");
        let default_dir = root.path().join("app-data");
        let custom_dir = root.path().join("custom-data");
        fs::create_dir_all(&custom_dir).expect("custom dir");

        let location = DataLocation::resolve(default_dir.clone()).expect("resolve");

        location.switch_to(&custom_dir).expect("switch to custom");
        assert!(location.location_file().is_file());

        location.switch_to(&default_dir).expect("switch to default");
        assert!(!location.location_file().exists());
    }

    #[test]
    fn malformed_pointer_file_is_rejected() {
        let root = tempdir().expect("temp dir");
        let default_dir = root.path().join("app-data");
        fs::create_dir_all(&default_dir).expect("default dir");
        fs::write(default_dir.join(LOCATION_FILE), "{not-json").expect("write bad pointer");

        let result = DataLocation::resolve(default_dir);

        assert!(matches!(
            result,
            Err(DataLocationError::InvalidLocationFile { .. })
        ));
    }
}
