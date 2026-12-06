//! Authentication, authorization, and password/session concerns.
//!
//! Authentication answers "who is using the app?". Authorization answers "what may they do?".
//! Account administration lives in `features::users`; this module must never depend on a business
//! feature.

#![allow(dead_code)] // skeleton: login/session land in Phase 3

pub(crate) mod authorization;
pub(crate) mod builtin_roles;
pub(crate) mod error;
pub(crate) mod model;
pub(crate) mod password;
pub(crate) mod repository;
pub(crate) mod service;
