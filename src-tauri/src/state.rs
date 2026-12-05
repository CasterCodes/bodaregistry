use std::sync::{Arc, RwLock};

use sqlx::SqlitePool;
use zeroize::Zeroize;

use crate::errors::AppError;
use crate::features::auth::authorization::AuthorizedActor;
use crate::features::vault::error::VaultError;
use crate::infrastructure::data_location::DataLocation;
use crate::infrastructure::database::DatabaseKey;

/// Shared application state managed by Tauri.
///
/// The pool is absent until the encrypted database has been unlocked. Commands must go through
/// [`AppState::pool`] so a locked app cannot accidentally run SQL.
pub struct AppState {
    /// Resolved default/custom data directory (database, keystore, backups, pointer file).
    pub location: DataLocation,
    pool: RwLock<Option<SqlitePool>>,
    database_key: RwLock<Option<DatabaseKey>>,
    /// Authenticated session. Only `features::auth` constructs `AuthorizedActor`.
    pub session: Arc<RwLock<Option<AuthorizedActor>>>,
}

impl AppState {
    pub fn new(location: DataLocation) -> Self {
        Self {
            location,
            pool: RwLock::new(None),
            database_key: RwLock::new(None),
            session: Arc::new(RwLock::new(None)),
        }
    }

    pub fn is_unlocked(&self) -> bool {
        self.pool
            .read()
            .map(|guard| guard.is_some())
            .unwrap_or(false)
    }

    /// Returns a cheap clone of the unlocked pool.
    pub fn pool(&self) -> Result<SqlitePool, AppError> {
        self.pool
            .read()
            .map_err(|_| AppError::internal("database lock poisoned"))?
            .clone()
            .ok_or_else(|| VaultError::Locked.into())
    }

    pub fn database_key(&self) -> Result<DatabaseKey, AppError> {
        self.database_key
            .read()
            .map_err(|_| AppError::internal("database key lock poisoned"))?
            .ok_or_else(|| VaultError::Locked.into())
    }

    pub fn unlock(&self, pool: SqlitePool, key: DatabaseKey) -> Result<(), AppError> {
        let mut pool_slot = self
            .pool
            .write()
            .map_err(|_| AppError::internal("database lock poisoned"))?;
        let mut key_slot = self
            .database_key
            .write()
            .map_err(|_| AppError::internal("database key lock poisoned"))?;
        *pool_slot = Some(pool);
        *key_slot = Some(key);
        Ok(())
    }

    /// Closes the pool and clears secrets/session. Safe to call when already locked.
    pub async fn lock(&self) -> Result<(), AppError> {
        let pool = self
            .pool
            .write()
            .map_err(|_| AppError::internal("database lock poisoned"))?
            .take();

        if let Some(mut key) = self
            .database_key
            .write()
            .map_err(|_| AppError::internal("database key lock poisoned"))?
            .take()
        {
            key.zeroize();
        }

        if let Ok(mut session) = self.session.write() {
            *session = None;
        }

        if let Some(pool) = pool {
            pool.close().await;
        }
        Ok(())
    }
}
