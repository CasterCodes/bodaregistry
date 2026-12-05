//! Application data location and database storage information.
//!
//! This feature owns the read-only database facts shown in the UI and the safe switch operation.
//! It coordinates the SQLite pool with the filesystem pointer managed by
//! [`crate::infrastructure::data_location`]. Switching never mutates the running database: it
//! copies the current database, writes the pointer, and the UI restarts the app.

pub(crate) mod error;
pub(crate) mod model;
pub(crate) mod service;
