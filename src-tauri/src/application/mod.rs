//! Cross-domain application workflows.
//!
//! A workflow owns the transaction when an operation genuinely spans more than one feature. It
//! coordinates feature services/repositories but must not absorb domain rules that belong to a
//! single feature. Single-domain transactions stay in that domain's service.

#![allow(dead_code)] // workflows are added as multi-domain features land

pub(crate) mod workflows;
