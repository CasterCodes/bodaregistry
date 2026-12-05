//! Technical infrastructure shared by the application.
//!
//! Business domains live in [`crate::features`]. Infrastructure holds implementation details such as
//! the database pool, migrations, filesystem access, logging, and backup storage. Features depend on
//! infrastructure; infrastructure never depends on features or commands.
//!
//! Add new infrastructure modules only when a real implementation needs them. Do not create empty
//! placeholder folders for symmetry.

#![allow(dead_code)] // Phase 2 implementation

pub(crate) mod data_location;
pub(crate) mod database;
