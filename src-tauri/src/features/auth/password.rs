//! Argon2id password hashing and verification.
//!
//! Never log passwords or password hashes. Hashing is CPU/memory intensive; callers run these
//! helpers on a blocking worker rather than the async reactor.

use argon2::{
    password_hash::{self, phc::PasswordHash, PasswordHasher, PasswordVerifier},
    Argon2,
};
use rand::{rngs::OsRng, Rng};

/// Hashes a plaintext password into an Argon2id PHC string.
pub fn hash(password: &str) -> Result<String, password_hash::Error> {
    Ok(Argon2::default()
        .hash_password(password.as_bytes())?
        .to_string())
}

/// Generates a readable one-time password without ambiguous characters.
pub fn generate_temporary_password() -> String {
    const ALPHABET: &[u8] = b"ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789";
    const LENGTH: usize = 14;
    let mut rng = OsRng;
    (0..LENGTH)
        .map(|_| ALPHABET[rng.gen_range(0..ALPHABET.len())] as char)
        .collect()
}

/// Verifies a plaintext password against a stored PHC string.
///
/// A wrong password is a normal `Ok(false)` result. Malformed hashes or hashing failures are
/// returned as errors so callers can report a safe internal error.
pub fn verify(password: &str, stored_hash: &str) -> Result<bool, password_hash::Error> {
    let parsed = PasswordHash::new(stored_hash)?;

    match Argon2::default().verify_password(password.as_bytes(), &parsed) {
        Ok(()) => Ok(true),
        Err(password_hash::Error::PasswordInvalid) => Ok(false),
        Err(error) => Err(error),
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn hashes_with_argon2id_and_verifies() {
        let hash = hash("correct horse battery staple").expect("hash");
        assert!(hash.starts_with("$argon2id$"));
        assert!(verify("correct horse battery staple", &hash).expect("verify"));
        assert!(!verify("wrong password", &hash).expect("verify wrong"));
    }

    #[test]
    fn malformed_hash_is_an_error() {
        assert!(verify("password", "not-a-phc-hash").is_err());
    }

    #[test]
    fn temporary_passwords_are_strong_and_readable() {
        let password = generate_temporary_password();
        assert_eq!(password.len(), 14);
        assert!(password.chars().all(|value| value.is_ascii_alphanumeric()));
        assert!(!password.contains('0'));
        assert!(!password.contains('O'));
        assert!(!password.contains('1'));
        assert!(!password.contains('I'));
    }
}
