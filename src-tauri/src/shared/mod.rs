//! Genuinely reusable infrastructure. Must not import feature modules.

#![allow(dead_code)] // foundational helpers are consumed as features land

pub(crate) mod ids;
pub(crate) mod money;
pub(crate) mod pagination;
pub(crate) mod time;
pub(crate) mod validation;
