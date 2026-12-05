//! Development seed data.
//!
//! The permission catalog is code-defined (`features::auth::authorization::Permission`) and synced
//! by `features::auth::repository::sync_permissions`. Default roles are created when the association
//! is created. Keep development seed data behind an explicit dev flag; never seed fake production
//! records.
