//! Optional convenience protection for the database key.
//!
//! On Windows the DEK is wrapped with user-scoped DPAPI. This lets the same Windows account open
//! the association database without retyping the password. It is deliberately only a convenience:
//! the password and recovery key remain the portable unlock paths.

use crate::infrastructure::database::DatabaseKey;

use super::error::VaultError;

#[cfg(windows)]
mod platform {
    use std::ptr;

    use windows_sys::Win32::Foundation::LocalFree;
    use windows_sys::Win32::Security::Cryptography::{
        CryptProtectData, CryptUnprotectData, CRYPTPROTECT_UI_FORBIDDEN, CRYPT_INTEGER_BLOB,
    };

    use crate::infrastructure::database::DatabaseKey;

    use super::super::error::VaultError;

    pub fn available() -> bool {
        true
    }

    pub fn protect(key: &DatabaseKey) -> Result<Vec<u8>, VaultError> {
        transform(key, true)
    }

    pub fn unprotect(blob: &[u8]) -> Result<DatabaseKey, VaultError> {
        let plaintext = transform(blob, false)?;
        if plaintext.len() != 32 {
            return Err(VaultError::InvalidKey);
        }
        let mut key = [0_u8; 32];
        key.copy_from_slice(&plaintext);
        Ok(key)
    }

    fn transform(input: &[u8], protect: bool) -> Result<Vec<u8>, VaultError> {
        let input_blob = CRYPT_INTEGER_BLOB {
            cbData: input.len() as u32,
            pbData: input.as_ptr() as *mut u8,
        };
        let mut output_blob = CRYPT_INTEGER_BLOB {
            cbData: 0,
            pbData: ptr::null_mut(),
        };

        let success = unsafe {
            if protect {
                CryptProtectData(
                    &input_blob,
                    ptr::null(),
                    ptr::null(),
                    ptr::null(),
                    ptr::null(),
                    CRYPTPROTECT_UI_FORBIDDEN,
                    &mut output_blob,
                )
            } else {
                CryptUnprotectData(
                    &input_blob,
                    ptr::null_mut(),
                    ptr::null(),
                    ptr::null(),
                    ptr::null(),
                    CRYPTPROTECT_UI_FORBIDDEN,
                    &mut output_blob,
                )
            }
        };

        if success == 0 {
            return Err(VaultError::WindowsProtectionFailed);
        }

        if output_blob.pbData.is_null() {
            return Err(VaultError::WindowsProtectionFailed);
        }

        let output = unsafe {
            std::slice::from_raw_parts(output_blob.pbData, output_blob.cbData as usize).to_vec()
        };
        unsafe {
            LocalFree(output_blob.pbData as *mut core::ffi::c_void);
        }
        Ok(output)
    }
}

#[cfg(not(windows))]
mod platform {
    use crate::infrastructure::database::DatabaseKey;

    use super::super::error::VaultError;

    pub fn available() -> bool {
        false
    }

    pub fn protect(_key: &DatabaseKey) -> Result<Vec<u8>, VaultError> {
        Err(VaultError::WindowsUnavailable)
    }

    pub fn unprotect(_blob: &[u8]) -> Result<DatabaseKey, VaultError> {
        Err(VaultError::WindowsUnavailable)
    }
}

pub fn available() -> bool {
    platform::available()
}

pub fn protect(key: &DatabaseKey) -> Result<Vec<u8>, VaultError> {
    platform::protect(key)
}

pub fn unprotect(blob: &[u8]) -> Result<DatabaseKey, VaultError> {
    platform::unprotect(blob)
}

#[cfg(all(test, windows))]
mod tests {
    use super::*;

    #[test]
    fn dpapi_round_trips_the_database_key() {
        let key = [7_u8; 32];
        let blob = protect(&key).expect("protect");
        assert_ne!(blob, key);
        assert_eq!(unprotect(&blob).expect("unprotect"), key);
    }
}
