//! Feature-first business domains.
//!
//! Dependency rules:
//! - A feature owns its models, DTOs, repositories, services, errors, validation, and tests.
//! - Features may depend on `shared`, `infrastructure`, and `features::auth`.
//! - Features must not import `commands` or any Tauri type.
//! - Repositories stay private to their feature unless an `application::workflows` use case
//!   explicitly coordinates a cross-domain transaction.
//! - A single-domain transaction stays in that domain's service.
//!
//! Each feature is expected to grow `model.rs`, `dto.rs`, `repository.rs`, `service.rs`,
//! `validation.rs`, and `error.rs` as it is implemented. `auth` is the identity/access exception.

#![allow(dead_code)] // skeleton modules are filled in phase by phase

pub(crate) mod associations;
pub(crate) mod audit;
pub(crate) mod auth;
pub(crate) mod backups;
pub(crate) mod dashboard;
pub(crate) mod discipline;
pub(crate) mod fines;
pub(crate) mod memberships;
pub(crate) mod motorcycles;
pub(crate) mod officials;
pub(crate) mod organizational_units;
pub(crate) mod reports;
pub(crate) mod riders;
pub(crate) mod roles;
pub(crate) mod settings;
pub(crate) mod stages;
pub(crate) mod storage;
pub(crate) mod users;
pub(crate) mod vault;
pub(crate) mod welfare;
