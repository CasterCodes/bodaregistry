//! SQLite pool construction.
//!
//! Production databases are opened through [`connect_encrypted`]. The plaintext helper exists only
//! for the one-time migration from the pre-encryption build and for test fixtures.

use std::path::{Path, PathBuf};
use std::time::Duration;

use sqlx::sqlite::{SqliteConnectOptions, SqliteJournalMode, SqlitePoolOptions};
use sqlx::SqlitePool;

/// File name inside the application data directory.
pub const DATABASE_FILE: &str = "boda-registry.db";

/// SQLCipher raw database key. The key never crosses IPC or appears in logs.
pub type DatabaseKey = [u8; 32];

/// Opens a plaintext database. Only use this for migration and tests.
pub async fn connect_plain(data_dir: &Path) -> Result<SqlitePool, sqlx::Error> {
    connect_with_key(data_dir, None).await
}

/// Opens a database encrypted with a SQLCipher raw key.
pub async fn connect_encrypted(
    data_dir: &Path,
    key: &DatabaseKey,
) -> Result<SqlitePool, sqlx::Error> {
    connect_with_key(data_dir, Some(key)).await
}

/// Opens a specific database file with a SQLCipher raw key.
pub async fn connect_encrypted_at(
    path: &Path,
    key: &DatabaseKey,
) -> Result<SqlitePool, sqlx::Error> {
    connect_with_path(path, Some(key)).await
}

/// Test-only alias kept for the existing plaintext fixtures.
#[cfg(test)]
pub async fn connect(data_dir: &Path) -> Result<SqlitePool, sqlx::Error> {
    connect_plain(data_dir).await
}

async fn connect_with_key(
    data_dir: &Path,
    key: Option<&DatabaseKey>,
) -> Result<SqlitePool, sqlx::Error> {
    let path: PathBuf = data_dir.join(DATABASE_FILE);
    connect_with_path(&path, key).await
}

async fn connect_with_path(
    path: &Path,
    key: Option<&DatabaseKey>,
) -> Result<SqlitePool, sqlx::Error> {
    let mut options = SqliteConnectOptions::new()
        .filename(path)
        .create_if_missing(true)
        .journal_mode(SqliteJournalMode::Wal)
        .foreign_keys(true)
        .busy_timeout(Duration::from_secs(5));

    if let Some(key) = key {
        // SQLCipher raw key syntax: x'<64 hex chars>'. Using a raw key skips SQLCipher's own
        // PBKDF2 because the DEK is already a full-entropy random key wrapped by our keystore.
        // SQLCipher expects the raw-key form as a quoted value: PRAGMA key = "x'...'".
        options = options.pragma("key", format!("\"x'{}'\"", hex_encode(key)));
    }

    SqlitePoolOptions::new()
        .max_connections(5)
        .connect_with(options)
        .await
}

/// Returns true when the file starts with the standard SQLite header.
pub fn is_plaintext_database(path: &Path) -> bool {
    use std::io::Read;

    const HEADER: &[u8; 16] = b"SQLite format 3\0";
    let mut header = [0_u8; 16];
    let Ok(mut file) = std::fs::File::open(path) else {
        return false;
    };
    file.read_exact(&mut header).is_ok() && &header == HEADER
}

/// Lowercase hex without an extra dependency.
pub(crate) fn hex_encode(bytes: &[u8]) -> String {
    const HEX: &[u8; 16] = b"0123456789abcdef";
    let mut output = String::with_capacity(bytes.len() * 2);
    for byte in bytes {
        output.push(HEX[(byte >> 4) as usize] as char);
        output.push(HEX[(byte & 0x0f) as usize] as char);
    }
    output
}
