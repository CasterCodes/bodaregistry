//! Register a rider as an association member.
//!
//! Planned transaction (Phase 4/5):
//! 1. Validate the rider identity (reuse an existing rider or create one).
//! 2. Create the association membership.
//! 3. Create the stage assignment.
//! 4. Append the audit row.
//! 5. Commit once; roll back on any failure.
//!
//! Ownership: `memberships` owns membership rules and `riders` remains reusable on its own. This
//! workflow exists only because the operation spans both features.
