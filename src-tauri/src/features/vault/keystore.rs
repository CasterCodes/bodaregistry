//! Key-envelope file used to unlock the SQLCipher database.
//!
//! The database is encrypted with a random 256-bit DEK. The keystore stores only *wrapped* copies
//! of that DEK: one wrapped by an Argon2id-derived KEK from the data password, one wrapped by a
//! high-entropy recovery key, and optionally one wrapped by Windows DPAPI for this Windows account.
//!
//! No plaintext DEK is written to disk, logged, or sent to the frontend.

use std::fs;
use std::io::ErrorKind;
use std::path::{Path, PathBuf};

use argon2::{Algorithm, Argon2, Params, Version};
use base64::{engine::general_purpose::STANDARD as BASE64, Engine as _};
use chacha20poly1305::{
    aead::{Aead, KeyInit, Payload},
    XChaCha20Poly1305, XNonce,
};
use rand::{rngs::OsRng, RngCore};
use serde::{Deserialize, Serialize};
use uuid::Uuid;
use zeroize::Zeroize;

use crate::infrastructure::database::DatabaseKey;
use crate::shared::time::now_rfc3339;

use super::error::VaultError;
use super::windows;

const KEYSTORE_VERSION: u32 = 1;
const MIN_PASSWORD_CHARS: usize = 12;
const SALT_LEN: usize = 16;
const NONCE_LEN: usize = 24;
const PASSWORD_AAD: &[u8] = b"boda-registry/vault/password/v1";
const RECOVERY_AAD: &[u8] = b"boda-registry/vault/recovery/v1";

const DEFAULT_M_COST: u32 = 19 * 1024;
const DEFAULT_T_COST: u32 = 2;
const DEFAULT_P_COST: u32 = 1;

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Keystore {
    pub version: u32,
    pub kdf: KdfParams,
    pub password_wrapped_key: WrappedKey,
    pub recovery_wrapped_key: WrappedKey,
    #[serde(default)]
    pub windows_protected_key: Option<String>,
    pub created_at: String,
    pub updated_at: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct KdfParams {
    pub algorithm: String,
    pub salt: String,
    pub m_cost: u32,
    pub t_cost: u32,
    pub p_cost: u32,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct WrappedKey {
    pub nonce: String,
    pub ciphertext: String,
}

impl Keystore {
    /// Builds a new envelope for a fresh random DEK and recovery key.
    pub fn create(password: &str, key: &DatabaseKey) -> Result<(Self, DatabaseKey), VaultError> {
        validate_password(password)?;

        let salt = random_bytes::<SALT_LEN>();
        let recovery_key = random_bytes::<32>();
        let kdf = KdfParams {
            algorithm: "argon2id".to_owned(),
            salt: BASE64.encode(salt),
            m_cost: DEFAULT_M_COST,
            t_cost: DEFAULT_T_COST,
            p_cost: DEFAULT_P_COST,
        };

        let mut kek = derive_kek(&kdf, password)?;
        let password_wrapped_key = wrap_key(&kek, key, PASSWORD_AAD)?;
        let recovery_wrapped_key = wrap_key(&recovery_key, key, RECOVERY_AAD)?;
        kek.zeroize();

        let now = now_rfc3339();
        Ok((
            Self {
                version: KEYSTORE_VERSION,
                kdf,
                password_wrapped_key,
                recovery_wrapped_key,
                windows_protected_key: None,
                created_at: now.clone(),
                updated_at: now,
            },
            recovery_key,
        ))
    }

    pub fn load(path: &Path) -> Result<Self, VaultError> {
        let contents = fs::read_to_string(path).map_err(|error| {
            if error.kind() == ErrorKind::NotFound {
                VaultError::KeystoreMissing
            } else {
                VaultError::Io
            }
        })?;

        let keystore: Self =
            serde_json::from_str(&contents).map_err(|_| VaultError::KeystoreInvalid)?;
        if keystore.version != KEYSTORE_VERSION {
            return Err(VaultError::KeystoreInvalid);
        }
        Ok(keystore)
    }

    pub fn save_atomic(&self, path: &Path) -> Result<(), VaultError> {
        let contents =
            serde_json::to_string_pretty(self).map_err(|_| VaultError::KeystoreInvalid)?;
        let temp_path = path.with_file_name(format!(
            ".{}.{}.tmp",
            path.file_name()
                .and_then(|value| value.to_str())
                .unwrap_or("vault"),
            Uuid::new_v4()
        ));

        fs::write(&temp_path, contents).map_err(|_| VaultError::Io)?;

        if path.exists() {
            let backup_path = path.with_file_name(format!(
                "{}.backup-{}",
                path.file_name()
                    .and_then(|value| value.to_str())
                    .unwrap_or("vault.json"),
                Uuid::new_v4()
            ));

            if let Err(error) = fs::rename(path, &backup_path) {
                let _ = fs::remove_file(&temp_path);
                tracing::error!(?error, "could not back up existing vault keystore");
                return Err(VaultError::Io);
            }

            if let Err(error) = fs::rename(&temp_path, path) {
                let _ = fs::rename(&backup_path, path);
                let _ = fs::remove_file(&temp_path);
                tracing::error!(?error, "could not install new vault keystore");
                return Err(VaultError::Io);
            }

            let _ = fs::remove_file(backup_path);
            return Ok(());
        }

        if let Err(error) = fs::rename(&temp_path, path) {
            let _ = fs::remove_file(&temp_path);
            tracing::error!(?error, "could not install vault keystore");
            return Err(VaultError::Io);
        }

        Ok(())
    }

    pub fn unwrap_with_password(&self, password: &str) -> Result<DatabaseKey, VaultError> {
        let mut kek = derive_kek(&self.kdf, password)?;
        let result = unwrap_key(&kek, &self.password_wrapped_key, PASSWORD_AAD)
            .map_err(|_| VaultError::InvalidPassword);
        kek.zeroize();
        result
    }

    pub fn unwrap_with_recovery(&self, recovery_key: &str) -> Result<DatabaseKey, VaultError> {
        let mut key = parse_recovery_key(recovery_key)?;
        let result = unwrap_key(&key, &self.recovery_wrapped_key, RECOVERY_AAD)
            .map_err(|_| VaultError::InvalidRecoveryKey);
        key.zeroize();
        result
    }

    pub fn unwrap_with_windows(&self) -> Result<DatabaseKey, VaultError> {
        let protected = self
            .windows_protected_key
            .as_deref()
            .ok_or(VaultError::WindowsUnavailable)?;
        let blob = BASE64
            .decode(protected)
            .map_err(|_| VaultError::KeystoreInvalid)?;
        windows::unprotect(&blob).map_err(|_| VaultError::InvalidKey)
    }

    pub fn enable_windows_key(&mut self, key: &DatabaseKey) -> Result<(), VaultError> {
        let protected = windows::protect(key)?;
        self.windows_protected_key = Some(BASE64.encode(protected));
        self.updated_at = now_rfc3339();
        Ok(())
    }

    pub fn has_windows_key(&self) -> bool {
        self.windows_protected_key.is_some()
    }

    pub fn recovery_key_display(recovery_key: &DatabaseKey) -> String {
        let hex = hex_encode(recovery_key).to_ascii_uppercase();
        hex.as_bytes()
            .chunks(4)
            .map(|chunk| std::str::from_utf8(chunk).unwrap_or_default())
            .collect::<Vec<_>>()
            .join("-")
    }
}

pub fn keystore_path(data_dir: &Path) -> PathBuf {
    data_dir.join("vault.json")
}

pub fn validate_password(password: &str) -> Result<(), VaultError> {
    if password.chars().count() < MIN_PASSWORD_CHARS {
        return Err(VaultError::WeakPassword);
    }
    Ok(())
}

fn derive_kek(kdf: &KdfParams, password: &str) -> Result<DatabaseKey, VaultError> {
    if kdf.algorithm != "argon2id" {
        return Err(VaultError::KeystoreInvalid);
    }

    let salt = BASE64
        .decode(&kdf.salt)
        .map_err(|_| VaultError::KeystoreInvalid)?;
    if salt.len() != SALT_LEN
        || !(8 * 1024..=512 * 1024).contains(&kdf.m_cost)
        || !(1..=10).contains(&kdf.t_cost)
        || !(1..=8).contains(&kdf.p_cost)
    {
        return Err(VaultError::KeystoreInvalid);
    }

    let params = Params::new(kdf.m_cost, kdf.t_cost, kdf.p_cost, Some(32))
        .map_err(|_| VaultError::KeystoreInvalid)?;
    let argon2 = Argon2::new(Algorithm::Argon2id, Version::V0x13, params);

    let mut output = [0_u8; 32];
    argon2
        .hash_password_into(password.as_bytes(), &salt, &mut output)
        .map_err(|_| VaultError::InvalidPassword)?;
    Ok(output)
}

fn wrap_key(
    wrapping_key: &DatabaseKey,
    key: &DatabaseKey,
    aad: &[u8],
) -> Result<WrappedKey, VaultError> {
    let mut nonce = [0_u8; NONCE_LEN];
    OsRng.fill_bytes(&mut nonce);

    let cipher =
        XChaCha20Poly1305::new_from_slice(wrapping_key).map_err(|_| VaultError::KeystoreInvalid)?;
    let ciphertext = cipher
        .encrypt(
            XNonce::from_slice(&nonce),
            Payload {
                msg: key.as_slice(),
                aad,
            },
        )
        .map_err(|_| VaultError::KeystoreInvalid)?;

    Ok(WrappedKey {
        nonce: BASE64.encode(nonce),
        ciphertext: BASE64.encode(ciphertext),
    })
}

fn unwrap_key(
    wrapping_key: &DatabaseKey,
    wrapped: &WrappedKey,
    aad: &[u8],
) -> Result<DatabaseKey, VaultError> {
    let nonce = BASE64
        .decode(&wrapped.nonce)
        .map_err(|_| VaultError::KeystoreInvalid)?;
    if nonce.len() != NONCE_LEN {
        return Err(VaultError::KeystoreInvalid);
    }
    let ciphertext = BASE64
        .decode(&wrapped.ciphertext)
        .map_err(|_| VaultError::KeystoreInvalid)?;
    if ciphertext.len() != 32 + 16 {
        return Err(VaultError::KeystoreInvalid);
    }

    let cipher =
        XChaCha20Poly1305::new_from_slice(wrapping_key).map_err(|_| VaultError::KeystoreInvalid)?;
    let plaintext = cipher
        .decrypt(
            XNonce::from_slice(&nonce),
            Payload {
                msg: &ciphertext,
                aad,
            },
        )
        .map_err(|_| VaultError::InvalidKey)?;

    if plaintext.len() != 32 {
        return Err(VaultError::KeystoreInvalid);
    }

    let mut key = [0_u8; 32];
    key.copy_from_slice(&plaintext);
    let mut plaintext = plaintext;
    plaintext.zeroize();
    Ok(key)
}

fn parse_recovery_key(value: &str) -> Result<DatabaseKey, VaultError> {
    let cleaned = value.trim().replace(['-', ' ', '\t', '\r', '\n'], "");
    if cleaned.len() != 64
        || !cleaned
            .chars()
            .all(|character| character.is_ascii_hexdigit())
    {
        return Err(VaultError::InvalidRecoveryKey);
    }

    let mut key = [0_u8; 32];
    for (index, byte) in key.iter_mut().enumerate() {
        let start = index * 2;
        *byte = u8::from_str_radix(&cleaned[start..start + 2], 16)
            .map_err(|_| VaultError::InvalidRecoveryKey)?;
    }
    Ok(key)
}

fn random_bytes<const N: usize>() -> [u8; N] {
    let mut bytes = [0_u8; N];
    OsRng.fill_bytes(&mut bytes);
    bytes
}

fn hex_encode(bytes: &[u8]) -> String {
    const HEX: &[u8; 16] = b"0123456789abcdef";
    let mut output = String::with_capacity(bytes.len() * 2);
    for byte in bytes {
        output.push(HEX[(byte >> 4) as usize] as char);
        output.push(HEX[(byte & 0x0f) as usize] as char);
    }
    output
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn envelopes_round_trip_with_password_and_recovery_key() {
        let key = random_bytes::<32>();
        let (keystore, recovery_key) =
            Keystore::create("correct horse battery staple", &key).expect("create keystore");
        let display = Keystore::recovery_key_display(&recovery_key);

        assert_eq!(
            keystore
                .unwrap_with_password("correct horse battery staple")
                .expect("password unwrap"),
            key
        );
        assert_eq!(
            keystore
                .unwrap_with_recovery(&display)
                .expect("recovery unwrap"),
            key
        );
        assert!(matches!(
            keystore.unwrap_with_password("wrong password"),
            Err(VaultError::InvalidPassword)
        ));
        let mut tampered = display.into_bytes();
        tampered[0] = if tampered[0] == b'0' { b'1' } else { b'0' };
        let tampered = String::from_utf8(tampered).expect("utf8");
        assert!(matches!(
            keystore.unwrap_with_recovery(&tampered),
            Err(VaultError::InvalidRecoveryKey)
        ));
    }

    #[test]
    fn keystore_file_round_trips_and_rejects_tampering() {
        let dir = tempfile::tempdir().expect("temp dir");
        let path = dir.path().join("vault.json");
        let key = random_bytes::<32>();
        let (keystore, _) =
            Keystore::create("correct horse battery staple", &key).expect("create keystore");
        keystore.save_atomic(&path).expect("save");
        let loaded = Keystore::load(&path).expect("load");

        assert_eq!(
            loaded
                .unwrap_with_password("correct horse battery staple")
                .expect("unwrap"),
            key
        );

        let mut contents = fs::read_to_string(&path).expect("read");
        contents = contents.replace("version", "tampered-version");
        fs::write(&path, contents).expect("write");
        assert!(matches!(
            Keystore::load(&path),
            Err(VaultError::KeystoreInvalid)
        ));
    }

    #[test]
    fn recovery_key_display_round_trips() {
        let key = random_bytes::<32>();
        let display = Keystore::recovery_key_display(&key);
        assert_eq!(display.len(), 64 + 15);
        assert_eq!(parse_recovery_key(&display).expect("parse"), key);
    }
}
