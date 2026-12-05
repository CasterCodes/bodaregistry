//! Association membership and stage assignment.
//!
//! Owns membership invariants: one active association membership per rider, history preserved on
//! transfer/end, and stage assignment rules. Cross-domain registration lives in
//! `application::workflows::register_member`.
//!
//! Planned: `model.rs`, `dto.rs`, `repository.rs`, `service.rs`, `validation.rs`, `error.rs`.
