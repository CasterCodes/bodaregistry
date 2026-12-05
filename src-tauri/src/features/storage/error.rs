use crate::errors::DomainError;
use crate::infrastructure::data_location::DataLocationError;

/// Data-location validation and switch failures.
#[derive(Debug, thiserror::Error)]
pub enum StorageError {
    #[error("Choose an absolute folder path.")]
    RelativeDirectory,

    #[error("That folder does not exist.")]
    MissingDirectory,

    #[error("That path is not a folder.")]
    NotDirectory,

    #[error("That folder is not writable.")]
    NotWritable,

    #[error("The data location file is invalid.")]
    InvalidLocationFile,

    #[error("The database could not be copied to that folder.")]
    CopyFailed,

    #[error("Could not access the selected folder.")]
    Io,
}

impl From<DataLocationError> for StorageError {
    fn from(error: DataLocationError) -> Self {
        match error {
            DataLocationError::RelativeDirectory(_) => Self::RelativeDirectory,
            DataLocationError::MissingDirectory(_) => Self::MissingDirectory,
            DataLocationError::NotDirectory(_) => Self::NotDirectory,
            DataLocationError::NotWritable(_) => Self::NotWritable,
            DataLocationError::InvalidLocationFile { .. } => Self::InvalidLocationFile,
            DataLocationError::SerializeLocationFile { .. } | DataLocationError::Io(_) => Self::Io,
        }
    }
}

impl DomainError for StorageError {
    fn code(&self) -> &'static str {
        match self {
            Self::RelativeDirectory => "STORAGE_PATH_RELATIVE",
            Self::MissingDirectory => "STORAGE_DIRECTORY_MISSING",
            Self::NotDirectory => "STORAGE_NOT_DIRECTORY",
            Self::NotWritable => "STORAGE_NOT_WRITABLE",
            Self::InvalidLocationFile => "STORAGE_INVALID_LOCATION_FILE",
            Self::CopyFailed => "STORAGE_COPY_FAILED",
            Self::Io => "STORAGE_IO",
        }
    }
}
