//! Append-only audit trail.
//!
//! Every mutation appends an audit row inside the same transaction as the mutation. Audit rows are
//! never updated or deleted by application code.
//!
//! Planned: `model.rs`, `repository.rs`, `service.rs`, `error.rs`.
