# 02 — Rust Backend Plan

> Depends on **Plan 01 — Architecture & Shared Contracts** (command names, payloads, errors,
> transaction boundaries). Read that first. Do not invent alternative names here.

---

## 0. Current backend state

Phase 1, the feature-first skeleton, Phase 2's database foundation, and the Phase 3 setup/auth slice are in place:

```
src-tauri/src/
├── main.rs
├── lib.rs                   # builder, plugins, setup, commands::register()
├── state.rs                 # AppState { pool, location, session }
├── errors/mod.rs            # DomainError + AppError umbrella
├── shared/
│   ├── ids.rs, money.rs, pagination.rs, time.rs, validation.rs
├── infrastructure/
│   ├── data_location.rs     # local default + optional custom data folder
│   └── database/            # connection, migrations, seed docs
├── i18n/report_labels.rs    # stub
├── application/workflows/setup.rs                # atomic first-run setup
├── application/workflows/register_member.rs     # stub
├── commands/                # register() + one module per domain
└── features/
    ├── auth/{authorization,error,model,password,repository,service}.rs
    ├── associations/{model,repository,service}.rs
    ├── stages/{model,repository,service}.rs
    ├── settings/{model,repository,service}.rs
    ├── storage/{error,model,service}.rs    # DB facts + safe data-folder switch (copies vault.json)
    ├── vault/{error,model,keystore,windows,service}.rs  # SQLCipher lifecycle + keystore + DPAPI
    └── <domain>/mod.rs      # remaining feature folders
```

```
src-tauri/migrations/
├── 0001_init.sql            # association, app_user, RBAC, settings, audit_log
└── 0002_setup.sql           # association.org_type + minimal stage table
```

Verified after encryption: `cargo fmt --check`, `cargo check`, `cargo check --bins`, and
`cargo test --lib` (47 tests) pass. The starter `greet` command is gone. Startup resolves the local
data folder and manages a locked `AppState`; the SQLCipher pool, migrations, and permission/role
seeds run only after the vault is created or unlocked. Registered commands:
`get_setup_status`, `complete_setup`, `login`, `logout`, `get_current_user`, `get_association`,
`list_stages`, `get_settings`, `update_settings`, `get_storage_info`, `switch_data_location`,
`get_vault_status`, `create_vault`, `protect_existing_vault`, `unlock_vault`, `lock_vault`,
`restart_app`, and `system::ping`.

Plugins already wired in `lib.rs` (order matters — **single-instance first**):

```rust
tauri_plugin_single_instance::init(|app, _argv, _cwd| { /* focus main window */ }),
tauri_plugin_log::Builder::new().build(),
tauri_plugin_store::Builder::new().build(),
tauri_plugin_window_state::Builder::new().build(),
tauri_plugin_dialog::init(),
tauri_plugin_fs::init(),
tauri_plugin_shell::init(),
tauri_plugin_sql::Builder::new().build(),
tauri_plugin_opener::init(),
```

> **Version constraints:** SQLx **0.8.6** (0.9.1 needs rustc ≥ 1.94; toolchain is 1.92).
> Keep `CARGO_BUILD_JOBS=2` for full builds on this machine (`0xc0000142` otherwise).

---

## 1. Target module layout

The authoritative tree and dependency rules are in **Plan 01 §4**. Backend features own their
models, DTOs, SQL, errors, validation, and tests:

```
src-tauri/src/
├── main.rs
├── lib.rs
├── state.rs
├── errors/mod.rs
├── shared/                  # ids, money, pagination, time, validation
├── infrastructure/
│   └── database/            # connection, migrations, seed
├── i18n/                    # report labels
├── application/workflows/   # cross-domain transactions
├── commands/                # thin Tauri boundary
└── features/
    ├── auth/
    │   ├── authorization.rs # Permission, AssociationAccess, AuthorizedActor
    │   ├── error.rs
    │   ├── model.rs
    │   ├── password.rs
    │   ├── repository.rs
    │   └── service.rs
    ├── users/
    ├── riders/
    │   ├── mod.rs
    │   ├── model.rs         # domain entity
    │   ├── dto.rs           # IPC payloads
    │   ├── repository.rs    # SQL only
    │   ├── service.rs       # rules + transactions
    │   └── error.rs
    └── <other domains>/
```

**Rules:** commands are thin (authorize → call service → return `AppError`). Repositories contain
SQL only. Services own business rules and transaction boundaries. Features never import
`commands/`; a cross-domain transaction is an `application/workflows` use case.

---

## 2. Phase B0 — Foundation (do this first)

### 2.1 Dependencies (`Cargo.toml`)

```toml
[dependencies]
tauri = { version = "2", features = [] }
tauri-plugin-opener = "2"
tauri-plugin-single-instance = "2"
tauri-plugin-log = "2"
tauri-plugin-store = "2"
tauri-plugin-window-state = "2"
tauri-plugin-dialog = "2"
tauri-plugin-fs = "2"
tauri-plugin-shell = "2"
serde = { version = "1", features = ["derive"] }
serde_json = "1"
sqlx = { version = "0.8.6", features = ["runtime-tokio", "sqlite", "macros", "migrate", "uuid", "time"] }
uuid = { version = "1", features = ["v4", "serde"] }
time = { version = "0.3", features = ["serde", "formatting", "parsing"] }
thiserror = "2"
tracing = "0.1"
tracing-subscriber = "0.3"
argon2 = "0.6"
csv = "1.4"

[dev-dependencies]
tempfile = "3"
```

### 2.2 `AppState` (`state.rs`)

```rust
use sqlx::SqlitePool;
use std::sync::{Arc, RwLock};
use crate::infrastructure::data_location::DataLocation;

pub struct AppState {
    pub pool: SqlitePool,
    pub location: DataLocation,
    /// Set by `login`, cleared by `logout`. Constructed only inside `features::auth`.
    pub session: Arc<RwLock<Option<crate::features::auth::authorization::AuthorizedActor>>>,
}

impl AppState {
    pub fn new(pool: SqlitePool, location: DataLocation) -> Self {
        Self { pool, location, session: Arc::new(RwLock::new(None)) }
    }
}
```

> Lock `session` only for a short clone/read/write; never hold the guard across an `.await`.

Managed in `lib.rs`:

```rust
.setup(|app| {
    let handle = app.handle().clone();
    tauri::async_runtime::block_on(async move {
        let default_dir = handle.path().app_local_data_dir()?;
        let location = crate::infrastructure::data_location::DataLocation::resolve(default_dir)?;
        let pool = crate::infrastructure::database::connect(location.data_dir()).await?;
        crate::infrastructure::database::run(&pool).await?;
        crate::features::auth::repository::sync_permissions(&pool).await?;
        handle.manage(crate::state::AppState::new(pool, location));
        Ok::<_, Box<dyn std::error::Error>>(())
    })?;
    Ok(())
})
```

> Blocking inside `setup` is acceptable for a small local DB; keep migrations fast. If startup grows,
> move to an async task and expose a `ready` event.

### 2.3 Database init (`infrastructure/database/`)

```rust
// connection.rs
pub async fn connect(dir: &std::path::Path) -> Result<SqlitePool, sqlx::Error> {
    let path = dir.join("boda-registry.db");
    let opts = sqlx::sqlite::SqliteConnectOptions::new()
        .filename(path)
        .create_if_missing(true)
        .journal_mode(sqlx::sqlite::SqliteJournalMode::Wal)
        .foreign_keys(true)
        .busy_timeout(std::time::Duration::from_secs(5));
    SqlitePoolOptions::new().max_connections(5).connect_with(opts).await
}
```

```rust
// migrations.rs
pub async fn run(pool: &SqlitePool) -> Result<(), sqlx::migrate::MigrateError> {
    sqlx::migrate!("./migrations").run(pool).await
}
```

`src-tauri/migrations/` is committed and ordered; `sqlx::migrate!` embeds it at build time.

### 2.3.1 Data location (`infrastructure/data_location.rs`)

- Default: `app_local_data_dir()` → `%LOCALAPPDATA%\com.bodaregistry.desktop`.
- Optional custom folder: the fixed default dir holds `data-location.json`:

```json
{ "dataDirectory": "D:\\BodaRegistry" }
```

- `DataLocation::resolve(default_dir)` reads the pointer, requires an absolute existing directory,
  and verifies it is writable. A missing custom directory is an error — never silently create an
  empty database.
- Logs/cache/config remain in the Tauri local app-data dir; only the database and backups move.
- `features/storage` exposes `get_storage_info` (paths, sizes, SQLite pragmas, migrations, counts)
  and `switch_data_location` (SettingsUpdate). Switching uses `VACUUM INTO` to make a consistent
  copy, backs up an existing target DB as `boda-registry.db.backup-<timestamp>-<uuid>`, writes/clears the
  pointer, and returns `restartRequired`; the UI calls `restart_app`.
- The app never swaps the live pool in-process. After a switch it restarts so the new directory is
  resolved at startup. WAL must stay on a local fixed drive; warn against network shares and
  removable drives.

### 2.4 Errors (`errors/mod.rs` + `features/<domain>/error.rs`)

Domain errors own their stable codes and safe messages. `AppError` is the umbrella and the only
error type that crosses IPC:

```rust
pub trait DomainError: std::error::Error + Send + Sync + 'static {
    fn code(&self) -> &'static str;
    fn public_message(&self) -> String { self.to_string() }
}

#[derive(Debug, thiserror::Error)]
pub enum AppError {
    #[error(transparent)] Auth(#[from] AuthError),
    #[error(transparent)] Setup(#[from] SetupError),
    #[error(transparent)] Storage(#[from] StorageError),
    #[error("A database error occurred.")] Database(#[from] sqlx::Error),
    #[error("A filesystem error occurred.")] Io(#[from] std::io::Error),
    #[error("An internal error occurred.")] Internal(String),
}
```

`Serialize` writes only `{ code, message }`; database/IO/internal details never leave the process.
Feature errors use `From<FeatureError> for AppError` or a shared wrapper as they are added.

> `message` is an **English fallback** for logs/diagnostics. The UI translates by `code`.
> Never return a translated label from Rust.

### 2.5 Command registration (`commands/mod.rs`)

```rust
pub mod associations; /* ... */

pub fn register() -> impl Fn(tauri::ipc::Invoke) -> bool + Send + Sync + 'static {
    tauri::generate_handler![
        auth::get_setup_status,
        auth::complete_setup,
        auth::login,
        auth::logout,
        auth::get_current_user,
        associations::get_association,
        stages::list_stages,
        settings::get_settings,
        settings::update_settings,
        storage::get_storage_info,
        storage::switch_data_location,
        vault::get_vault_status,
        vault::create_vault,
        vault::protect_existing_vault,
        vault::unlock_vault,
        vault::lock_vault,
        system::restart_app,
        // ...
    ]
}
```

`lib.rs`:

```rust
.invoke_handler(crate::commands::register())
```

---

## 3. Foundation migration v1 (`0001_init.sql`)

Phase 2 creates **only foundation tables**. Domain tables are added by the slice that owns them.

```sql
PRAGMA foreign_keys = ON;

CREATE TABLE association (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  county TEXT, sub_county TEXT, phone TEXT, office_location TEXT,
  created_at TEXT NOT NULL, updated_at TEXT NOT NULL
);

-- No role column: authorization is per scope through user_role.
CREATE TABLE app_user (
  id TEXT PRIMARY KEY,
  username TEXT NOT NULL,
  password_hash TEXT NOT NULL,
  display_name TEXT NOT NULL,
  phone TEXT,
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active','inactive')),
  last_login_at TEXT,
  created_at TEXT NOT NULL, updated_at TEXT NOT NULL
);
CREATE UNIQUE INDEX ux_app_user_username ON app_user(username);

CREATE TABLE role (
  id TEXT PRIMARY KEY,
  code TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  description TEXT,
  is_builtin INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL, updated_at TEXT NOT NULL
);

CREATE TABLE permission (
  id TEXT PRIMARY KEY,
  code TEXT NOT NULL UNIQUE,        -- 'rider:read', 'fine:record_payment', ...
  description TEXT
);

CREATE TABLE user_role (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES app_user(id),
  role_id TEXT NOT NULL REFERENCES role(id),
  association_id TEXT NOT NULL REFERENCES association(id),
  stage_id TEXT,                    -- NULL = association-wide scope
  created_at TEXT NOT NULL
);
CREATE UNIQUE INDEX ux_user_role_scope
  ON user_role(user_id, role_id, association_id, COALESCE(stage_id, ''));

CREATE TABLE role_permission (
  role_id TEXT NOT NULL REFERENCES role(id),
  permission_id TEXT NOT NULL REFERENCES permission(id),
  PRIMARY KEY (role_id, permission_id)
);

CREATE TABLE settings (
  association_id TEXT PRIMARY KEY REFERENCES association(id),
  rules_json TEXT,
  backup_prefs_json TEXT,
  updated_at TEXT NOT NULL
);

CREATE TABLE audit_log (
  id TEXT PRIMARY KEY,
  association_id TEXT NOT NULL REFERENCES association(id),
  actor_user_id TEXT REFERENCES app_user(id),
  action TEXT NOT NULL,
  entity_type TEXT NOT NULL,
  entity_id TEXT,
  payload_json TEXT,
  created_at TEXT NOT NULL
);
CREATE INDEX ix_audit_log_association_created
  ON audit_log(association_id, created_at DESC);
```

Invariants: **UUID v4 TEXT ids, RFC 3339 TEXT timestamps, integer whole KES for money,
`association_id` on association-owned rows, partial unique indexes for "one active".**

SQLx owns `_sqlx_migrations`; never create a `schema_migrations` table.

### 3.1 Added by the riders/memberships slice (B2)

`rider` is identity only (no `association_id`); membership is the association link:

```sql
CREATE TABLE rider (
  id TEXT PRIMARY KEY,
  first_name TEXT NOT NULL, last_name TEXT NOT NULL,
  phone TEXT NOT NULL, national_id TEXT,
  status TEXT NOT NULL DEFAULT 'active',
  archived_at TEXT,
  created_at TEXT NOT NULL, updated_at TEXT NOT NULL
);
CREATE UNIQUE INDEX ux_rider_phone ON rider(phone) WHERE archived_at IS NULL;

CREATE TABLE association_membership (
  id TEXT PRIMARY KEY,
  association_id TEXT NOT NULL REFERENCES association(id),
  rider_id TEXT NOT NULL REFERENCES rider(id),
  started_at TEXT NOT NULL, ended_at TEXT,
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active','ended')),
  created_at TEXT NOT NULL, updated_at TEXT NOT NULL
);
CREATE UNIQUE INDEX ux_association_membership_active
  ON association_membership(rider_id) WHERE ended_at IS NULL;

CREATE TABLE stage_membership (
  id TEXT PRIMARY KEY,
  association_id TEXT NOT NULL REFERENCES association(id),
  association_membership_id TEXT NOT NULL REFERENCES association_membership(id),
  stage_id TEXT NOT NULL REFERENCES stage(id),
  started_at TEXT NOT NULL, ended_at TEXT,
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active','ended')),
  created_at TEXT NOT NULL, updated_at TEXT NOT NULL
);
CREATE UNIQUE INDEX ux_stage_membership_active
  ON stage_membership(association_membership_id) WHERE ended_at IS NULL;
```

---

## 4. Phase B1 — Association, units, stages

- `features/associations/`, `features/organizational_units/`, `features/stages/`.
- Each feature: `model.rs`, `dto.rs`, `repository.rs`, `service.rs`, `error.rs` as needed.
- **Phase 3 minimum delivered:** association read (`get_association`), initial stage creation inside
  setup, and `list_stages`; full CRUD/archive lands in Phase 4.
- Repositories: `get`, `create`, `update`, `list` with `Page<T>`.
- Services: validate non-empty name; prevent archiving a stage with active memberships.
- Commands per Plan 01 catalogue; authorization via `AuthorizedActor`.
- Setup bootstrap is the unauthenticated `get_setup_status` → `complete_setup` pair. Once setup
  exists it is rejected; do not expose separate unauthenticated create-association/admin commands.
- **Tests:** setup creates association + stages atomically; stage list is association-scoped;
  duplicate stage names rejected; full create/archive tests move with Phase 4 CRUD.

---

## 5. Phase B2 — Auth, riders & memberships

> **Riders/memberships are the reference vertical slice.** The full end-to-end blueprint is in
> **Plan 05 — Rider Feature Example**. Implement it once, then clone the pattern.

### Auth (Phase 3, before data entry)

- `features/auth/`: `get_setup_status`, `complete_setup`, `login`, `logout`, `get_current_user`,
  `password.rs` (Argon2id), `authorization.rs` (`Permission`, `AssociationAccess`,
  `AuthorizedActor`), and `sync_builtin_roles`.
- `application/workflows/setup.rs`: validates first-run input, hashes the password, and creates
  association + stages + admin + admin role assignment + settings + audit in one transaction.
- `features/users/`: account CRUD and role assignment (`user_role` per association/stage scope)
  lands with officials/RBAC administration.
- Authorization reloads the actor from the DB per command; requests construct the actor, domain
  services only consume it.
- **Tests:** wrong password → `AUTH_INVALID_CREDENTIALS`; inactive account rejected; setup cannot
  run twice; weak password rejected before writes; built-in admin role has every permission;
  missing permission → `AUTH_FORBIDDEN`; actor cannot see another association's rows.

### Riders (identity only)

- `features/riders/` with `#[serde(rename_all = "camelCase")]` models and `FromRow`.
- `repository.rs`: `create`, `list` (search name/phone, filter by stage via membership join,
  paginate, whitelist sort), `get`, `update`, `archive`.
- `service.rs`: normalize phone/name; reject duplicate active phone; audit.

### Memberships (association + stage history)

- `features/memberships/` owns `association_membership` and `stage_membership`.
- `register_member` is an **`application/workflows`** use case: rider create/reuse → association
  membership → stage membership → audit in one transaction.
- `transfer_rider` and `end_membership` stay in the memberships service.
- **Tests:** register; duplicate phone → `RIDER_PHONE_CONFLICT`; list search; transfer preserves
  history; one-active indexes enforced; cross-association access denied.

---

## 6. Phase B3–B7 — Other domains

Follow the same feature-local pattern:

| Phase | Domain | Key rule |
| --- | --- | --- |
| B3 | Motorcycles | unique `reg_no` per association; assignment separate from rider identity |
| B4 | Welfare | contributions only to open cases; handover ≤ collected balance |
| B5 | Discipline & fines | payment ≤ outstanding; status derived from payments; appeals |
| B6 | Officials & roles | one active term per role; role/permission administration |
| B7 | Users | account admin only; no login logic; assign scoped roles |

> **Sequencing note (phases.md):** authentication, the first admin, and `AuthorizedActor` ship in
> **Phase 3** before rider registration. Full RBAC administration follows with officials/users.

Each phase: migration (if new tables), feature models/DTOs/repositories/services, thin commands,
tests, then the matching Plan 03 UI slice.

---

## 7. Phase B7 — Reports, backups, audit, settings

### 7.1 Reports (locale-aware)

> Full language plan: **Plan 04 — Languages & Localization**.
Reports are generated in Rust (CSV/printable HTML) and must accept the user's language.

```rust
// i18n/report_labels.rs
pub fn labels(locale: &str) -> ReportLabels {
    match locale {
        "sw" => ReportLabels { riders: "Wanachama", fines: "Faini", total: "Jumla", /* ... */ },
        _ => ReportLabels { riders: "Riders", fines: "Fines", total: "Total", /* ... */ },
    }
}
```

- Commands: `generate_report(locale: String, ...)` and `export_report(locale, ...)`.
- Validate locale: accept `en`/`sw`; **fallback to `en`** for anything else.
- Labels come from the map; **data values are never translated** (names, phone numbers, codes).
- Currency formatted as KES with locale-aware separators.
- **Tests:** `labels("sw").riders == "Wanachama"`; unknown locale falls back to English.

### 7.2 Backups

- `create_backup`: checkpoint WAL → copy DB to `backups/<timestamp>.db` → return path.
- `list_backups`: read directory, newest first.
- `restore_backup`: validate file → close pool → backup current → replace → reopen → migrate.
- **Tests:** backup file exists and opens; restore round-trips a known row.

### 7.3 Audit & settings

- `list_audit_log` paginated, newest first.
- `get_settings` / `update_settings` cover **association** settings only (name, contact, rules).
  Language is an application preference and lives in the frontend store — **not** here.

---

## 8. Logging & tracing

- `tracing_subscriber` initialized in `lib.rs` (or via `tauri-plugin-log`).
- Log command entry (debug), business rejections (warn), unexpected errors (error).
- **Never log passwords, hashes, or full national IDs.**

---

## 9. Testing strategy

- Use `tempfile::tempdir()` + a fresh SQLite file per test; run migrations.
- Unit-test services against the real DB (SQLx + SQLite), not mocks.
- Cover: happy path, validation failure, conflict, transaction rollback, permission denial,
  and cross-association isolation.
- Run `cargo test` (and `cargo check`) before declaring a slice done.
- For reports: test both locales and the fallback.

---

## 10. Acceptance for the backend

- [ ] `AppState` managed (`pool`, `location`, `session`); DB under the local data dir (or custom
      folder) with WAL + foreign keys.
- [ ] Foundation migration runs on startup; `_sqlx_migrations` is the only migration ledger.
- [ ] Every command in Plan 01 §5.2 exists and is registered.
- [ ] Commands are thin and authorize via `AuthorizedActor`; no client-supplied `associationId`
      is trusted.
- [ ] Mutations write audit rows; required transactions are atomic.
- [ ] Domain errors compose into `AppError`; serialized `{ code, message }` is safe and stable.
- [ ] Money is stored as integer whole KES; no floats or cents.
- [ ] Riders are identity-only; association/stage memberships carry history.
- [ ] Reports accept `locale` (`en`/`sw`, fallback `en`) and never translate data.
- [ ] Rust tests cover each domain's core rule and pass.
- [ ] No secrets or translated labels stored in the DB.
