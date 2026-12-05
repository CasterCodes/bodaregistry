# BodaManager (Boda Registry) — Recommended Development Build Order

> **Naming:** the roadmap was drafted as **BodaManager**; the repository and installed app are
> **Boda Registry** (`com.bodaregistry.desktop`). Implementation names below follow the repo. Treat
> "BodaManager" as the working product name.
>
> **Relationship to the other plans:** this file is the **sequencing layer**. It does not replace the
> contracts:
> - **01** — architecture, domain model, IPC contract, transactions
> - **02** — Rust backend phases B0–B7
> - **03** — React frontend phases F0–F7
> - **04** — English/Kiswahili localization
> - **05** — complete Rider vertical slice (the template)
>
> Build each feature **vertically**: database → Rust model → repository → service → command →
> TypeScript service → hook → UI → i18n → tests. Do not build all screens first and connect the
> database later.

---

## 0. Reality check before starting

| Topic | Draft said | This repo actually uses | Action |
| --- | --- | --- | --- |
| Package manager | pnpm | **npm** (`package-lock.json`) | Use npm; do not introduce pnpm |
| App name | BodaManager | **Boda Registry** | Keep repo name; "BodaManager" is the working title |
| Table names | plural (`associations`, `audit_logs`) | **singular** (`association`, `audit_log`) per Plan 02 | Use singular |
| Migration tracking | manual `schema_migrations` | SQLx `_sqlx_migrations` | Do **not** create a manual table |
| Associations | multiple / transfers | **one association per database** (Plan 01) | Stage transfers now; association transfers deferred |
| Roles | `roles`/`permissions` RBAC | **RBAC adopted**; `app_user` has no `role` column | Implement in Phase 2/3 |
| Backend layout | layer-first (`models/`, `repositories/`, `services/`) | **feature-first** (`features/<domain>/`) | Follow Plan 01 §4; commands stay centralized |
| Foundation | 0/10 | Phase 1 + feature-first skeleton done | See §5 current checklist |

**Locked constraints:** Tauri **2.12.7**, React **19.3.1**, react-router **8.5.3**, Vite **7.3.2**
(Vite 8 deferred), SQLx **0.8.6** (rustc 1.92), Node **22.23.2**, npm **10.9.8**.
Full Tauri builds may need `CARGO_BUILD_JOBS=2` (`0xc0000142` otherwise).

---

## 1. Build principles

1. **One feature at a time, end to end.** A phase is done only when the DB, Rust, React, i18n, and
   tests all work together.
2. **No screens-first development.** Every screen is backed by a real command against SQLite.
3. **Transactions for multi-step rules.** Transfers, contributions, payments, setup, and restore.
4. **Stable codes, translated labels.** DB stores `active`, `paid`, etc.; UI translates via `t()`.
5. **Offline-first.** No network dependency for any core workflow.
6. **Verify every phase.** `cargo check`/`cargo test`, `tsc --noEmit`, `npm run build`, `npm test`.
7. **English + Kiswahili as part of done.** New keys land in `en` and `sw` (Plan 04).

---

## 2. Phase map

| # | Phase | Existing plan mapping | Release |
| --- | --- | --- | --- |
| 1 | Project foundation | Plan 01; Plan 03 F0; P0 | 0.1 |
| 2 | Database foundation | Plan 02 B0; P0 | 0.1 |
| 3 | First-time setup & authentication | Plan 02 B1/B6; Plan 03 F1; Plan 04 | 0.1 |
| 4 | Association & stage management | Plan 02 B1; Plan 03 F1 | 0.1 |
| 5 | Rider management | Plan 02 B2; Plan 03 F2; **Plan 05** | 0.2 |
| 6 | Stage membership & transfers | Plan 02 B2; Plan 03 F2 | 0.2 |
| 7 | Motorcycle management | Plan 02 B3; Plan 03 F3 | 0.2 |
| 8 | Welfare management | Plan 02 B4; Plan 03 F4 | 0.3 |
| 9 | Discipline & fines | Plan 02 B5; Plan 03 F5 | 0.3 |
| 10 | Officials & permissions | Plan 02 B6; Plan 03 F6 | 0.3 |
| 11 | Reports & backups | Plan 02 B7; Plan 03 F7; Plan 04 | 1.0 |
| 12 | Testing & distribution | Plan 02/03 tests; P8 | 1.0 |

---

## 3. Detailed phases

### Phase 1 — Project foundation

**Goal:** an offline Windows window that renders React and can invoke a Rust command.

**Status:** done. In the repo:

- Tauri 2.12.7, React 19.3.1, TypeScript 5.8.3, Vite 7.3.2
- Tailwind CSS 4.2.4, shadcn/ui, `radix-ui`, `lucide-react`
- React Router 8.5.3, TanStack Query 5.99.2
- Biome 2.6.9, Vitest 5.1.2, Testing Library
- npm scripts `test`, `test:watch`, `lint`, `format`

**Completed tasks**

- [x] Feature-first Rust skeleton: `features/<domain>/`, `commands/`, `application/workflows/`,
      `shared/`, `infrastructure/`, `errors/`, `i18n/`, `state.rs`; `models/repositories/services`
      removed.
- [x] Capabilities least-privilege: `core:default` + `log:default`; desktop adds
      `window-state:default`.
- [x] Logging initialized (`tauri-plugin-log`), setup logs the app-data directory.
- [x] Scratch `ping` command returns app identity; `BackendStatus.tsx` calls it via
      `systemService.ping()` and TanStack Query.
- [x] Starter `greet` command removed.

**Verification:** `cargo fmt --check`, `cargo check`, `cargo test` (16 then; 20 after Phase 2),
`tsc --noEmit`, `npm test` (4 passed), and `npm run build` all succeed.

**Completion criteria:** the desktop window opens, React renders, and `invoke` reaches Rust.

> **Deviation:** the draft says "configure pnpm". This repo uses **npm**; do not switch.

---

### Phase 2 — Database foundation

**Goal:** a real SQLite database with migrations, transactions, and typed errors before any business
screen exists.

**Status:** done. `infrastructure/database` connects with WAL + foreign keys, runs
`migrations/0001_init.sql`, syncs the permission catalog, and manages
`AppState { pool, location, session }` with `DataLocation` resolving the local default or an
optional custom folder.

**Tasks**

1. Configure SQLx + SQLite (already installed: 0.8.6).
2. Connection pool + `AppState { pool, location, session }`.
3. `PRAGMA journal_mode=WAL; PRAGMA foreign_keys=ON;`.
4. `sqlx::migrate!("./migrations")` on startup.
5. UUID v4 generation (Rust).
6. Transaction helpers / feature + workflow boundaries.
7. `AppError` umbrella with domain errors composed via `DomainError`; stable `{ code, message }`.
8. DB initialization under `%LOCALAPPDATA%\com.bodaregistry.desktop\` (custom folder via
   `data-location.json`, managed from `/storage`).
9. Version tracking via **`_sqlx_migrations`** (SQLx-managed).
10. Integration tests with `tempfile` + a throwaway SQLite file.
11. Seed the `permission` catalog from `features::auth::authorization::Permission` at startup.
12. Money is integer whole KES in DB/IPC (`amount_kes` / `amountKes`), never floats or cents.

**Initial tables** (singular, matching Plan 02)

| Table | Purpose |
| --- | --- |
| `association` | The single association this database belongs to |
| `app_user` | Login accounts (not officials); no `role` column |
| `role` | Named roles (admin, chairperson, treasurer, …) |
| `permission` | Granular `resource:action` codes |
| `user_role` | User ↔ role **per association/stage scope** |
| `role_permission` | Role ↔ permission |
| `settings` | Association settings (not language) |
| `audit_log` | Append-only audit trail |

> **Do not create `schema_migrations`.** SQLx owns `_sqlx_migrations`.
> **Do not create `app_settings`.** Use `settings` (association) + local preference store (language).

**Completion criteria:** the app initializes a DB, applies migrations, inserts/retrieves test data,
and returns a clean `AppError` on failure.

**Verification:** `cargo fmt --check`, `cargo check`, `cargo test` (24 passed). Tests cover
foundation tables, WAL/foreign keys, idempotent permission seeding, settings round-trip, transaction
rollback, FK rejection, and data-location resolution.

> **Decision resolved:** RBAC is adopted. `app_user` has no `role` column; authorization is resolved
> per association/stage scope through `user_role` + `role_permission`.

---

### Phase 3 — First-time setup and authentication

**Goal:** install offline → create association → create administrator → log in.

**Status (in progress):** backend setup/auth, the core React flow, language selection, and the
Data & Storage page are implemented and verified: `0002_setup.sql`, Argon2id, DB-reloaded sessions,
atomic `complete_setup`, `get_setup_status`, login/logout, scoped authorization, Splash/Login/
SetupWizard wiring, English/Kiswahili i18n, `/storage` DB facts + safe folder switch, and the
SQLCipher vault gate (`/vault`: create/protect/unlock/lock, recovery key, optional DPAPI). The
current suite has **47 passing Rust tests + 5 frontend tests**. Remaining: decide whether
setup should require one stage immediately, finish encryption verification, and run an end-to-end
UI smoke test.

**Setup workflow** (language first, per Plan 04)

1. **Language:** English / Kiswahili.
2. Welcome.
3. Create association.
4. Association details (name, county, sub-county, phone, office).
5. Optional organizational structure.
6. First administrator (username, full name, password).
7. Initial stages.
8. Complete → dashboard.

**Authentication**

- Local username + password; **Argon2id** hash only.
- Login/logout; session stored in `AppState.session` as an `AuthorizedActor`.
- Authorization is backend-enforced; a user may have multiple association/stage scopes.
- User activation/deactivation.
- First admin created **by the setup flow**, never inserted manually.
- `features/auth` owns login/logout/session/password/authorization; `features/users` owns account
  administration only.

**Tables:** `app_user`, `role`, `permission`, `user_role`, `role_permission`, `settings`,
`association`.

> **Dependency:** setup creates initial stages, so add the `stage` table in this phase (minimal) and
> expand its management in Phase 4. Alternatively, move stage creation to Phase 4 and keep setup to
> association + admin only.

**Business rules**

- Setup is first-run only: a completed setup cannot run again and returns `AUTH_SETUP_COMPLETE`.
- At least one stage is required before riders. Current setup permits zero initial stages; enforce
  this either in setup validation or at rider registration (decision pending).
- The first user gets the seeded `admin` role (all 49 permissions) scoped to the association.
- Password is never logged or persisted in plaintext.
- After setup, bootstrap commands return `AUTH_SETUP_COMPLETE`; protected commands require an actor.

**Completion criteria:** a person can install the app, configure an association, choose a language,
and log in without internet access. Implementation is in place; final manual smoke verification is
still pending.

---

### Phase 4 — Association and stage management

**Goal:** configure the organizational structure before registering riders.

**Tables:** `association`, `organizational_unit`, `stage`, optional `pickup_point`.

**Screens / routes**

- Association profile (`/settings` or `/association`)
- Organizational units (`/units`)
- Stage list (`/stages`)
- Register stage (`/stages/new`)
- Edit stage (`/stages/:id`)
- Stage details (`/stages/:id`)
- Deactivate stage

**Business rules**

- A stage belongs to the association.
- Organizational levels are optional (county / sub-county / stage).
- A stage with historical records is **deactivated**, never hard-deleted.
- Stage names are unique within their organizational scope.
- `pickup_point` is optional; add only if the association actually uses it (not in Plan 01).

**Completion criteria:** an association can configure its structure and manage stages.

---

### Phase 5 — Rider management

**Goal:** the first major business feature; the app starts being useful.

> **Reference implementation:** **Plan 05** is the complete vertical slice. Build it once, then reuse
> the pattern.

**Tables**

- `rider` — identity only; no `association_id`, no motorcycle column.
- `association_membership` — rider ↔ association, with history.
- `stage_membership` — rider ↔ stage within an association membership, with history.

> **Sequencing note:** `register_member` is the `application/workflows` use case that inserts rider
> (or reuses an existing identity) + association membership + stage membership + audit in one
> transaction. Phase 5 delivers registration; Phase 6 adds transfers and membership history UI.

**Screens / routes**

- Rider register (`/riders`)
- Register rider (`/riders/new`)
- Rider details (`/riders/:id`)
- Edit rider (`/riders/:id/edit`)
- Search / filter by status and stage
- Rider profile and history

**Important functionality**

- Membership number generation (unique per association).
- Duplicate detection (phone, national ID, similar name).
- Optional photograph path.
- Activate/deactivate membership.
- Display membership history.

**Extensions to Plan 01**

- Add `membership_no` to `association_membership` (unique per association) and `photo_path` to
  `rider` (or a `rider_photo` table if files are managed).
- Store photos outside the DB (app data dir) and keep only the path.

**Completion criteria:** an association can register, search, view, and manage riders.

---

### Phase 6 — Stage membership and transfers

**Goal:** move riders between stages without losing history.

**Tables:** `association_membership`, `stage_membership` (history preserved; no single flat
`membership` table).

**Screens / routes**

- Assign rider to stage
- Transfer rider (dialog on rider details)
- Stage membership register (`/stages/:id/members`)
- Rider stage history

**Business rules**

- Only **one active association membership** and **one active stage membership** per rider
  (partial unique indexes).
- A transfer ends the old stage membership and creates a new one; history is never deleted.
- The transfer runs in **one transaction** and writes an audit row.
- Authorization uses the actor's association scope; client-supplied association ids are ignored.

**Association transfers — recommendation: defer**

The draft also asks to transfer a rider between **associations**. This repo is **one association per
database**, so an association transfer is either a cross-database operation or requires a
multi-association model. Neither is designed yet.

- **Now:** implement **stage transfers** (Phase 6) using `stage_membership` history.
- **Later:** design cross-database association transfers with an export/import and ownership model.
  The local `association_membership` history already preserves membership history.

**Completion criteria:** a rider can move between stages with full history preserved; association
transfers are explicitly deferred.

---

### Phase 7 — Motorcycle management

**Goal:** track motorcycles separately from their current operator.

**Tables**

- `motorcycle` — reg no, make, model, owner, status.
- `motorcycle_assignment` — rider ↔ motorcycle history.

> Plan 01 has `Motorcycle.ownerRiderId`; add `motorcycle_assignment` for history if ownership and
> operation differ (recommended).

**Screens / routes**

- Motorcycle register (`/motorcycles`)
- Register motorcycle (`/motorcycles/new`)
- Motorcycle details (`/motorcycles/:id`)
- Assign operator
- Change operator
- Motorcycle history

**Completion criteria:** ownership and current operator are tracked independently with history.

---

### Phase 8 — Welfare management

**Goal:** capture the mutual-support history; give this module real attention.

**Tables**

- `welfare_case`
- `welfare_contribution` (cash and non-cash)
- `external_contributor` (optional; Plan 01 stores `external_name` inline)
- `welfare_handover`
- `welfare_case_update` (optional)

**Build order**

1. Create welfare cases.
2. View and manage cases.
3. Record monetary contributions.
4. Record non-cash contributions.
5. Register external contributors.
6. Calculate contribution summaries.
7. Record handovers.
8. Display rider welfare history.

**Important tests**

- A rider from another stage can contribute.
- A non-member can contribute if enabled.
- Contributions stay attached to the original case after a rider transfers.
- Non-cash assistance is excluded from monetary totals.
- Corrections preserve an audit trail.
- Handovers are independent of contributions.

> **Interpretation:** "independent" means handovers are separate records, not unconstrained. Keep the
> Plan 01 guard: a handover cannot exceed the case's collected balance unless the association
> explicitly enables over-handover.

**Completion criteria:** a complete case can be opened, funded, and handed over.

---

### Phase 9 — Discipline and fines

**Goal:** track violations, charges, payments, and balances.

**Tables**

- `discipline_rule` (add optional `stage_id` for stage-level rules)
- `violation`
- `fine` (snapshot the amount at issue time)
- `fine_payment`
- `appeal` (optional)

**Build order**

1. Association-level rules.
2. Stage-level rules.
3. Record violations.
4. Issue fines.
5. Record payments.
6. Calculate outstanding balances.
7. Handle waivers/disputes.
8. Handle appeals.

**Important tests**

- A stage rule does not apply to another stage.
- Changing a default fine does not change existing fines (snapshot).
- Partial payments calculate correctly.
- Duplicate payment submissions are prevented (idempotency key/reference).
- A waived fine keeps its original history.

**Completion criteria:** violations, charges, payments, and outstanding fines are correct and auditable.

---

### Phase 10 — Officials and permissions

**Goal:** let different officials use the app with appropriate permissions.

**Tables**

- `official_position`
- `official_appointment`
- `app_user`
- `role`, `permission`, `user_role`, `role_permission`

**Screens / routes**

- Officials register (`/officials`)
- Leadership positions
- Appoint official
- End appointment
- User accounts (`/users`)
- Role and permission management

**Business rule:** **elected/appointed officials are separate from login accounts.** An official may
exist without a user account, and a user account is not automatically an official.

- `features/auth` owns authentication/session/authorization; `features/users` owns account CRUD and
  `user_role` assignment; `features/roles` owns role/permission administration if it grows.
- Permission checks happen in Rust commands/services; UI hiding is convenience only.
- Role assignment is scoped to association (and optionally stage).

**Completion criteria:** roles and permissions gate commands and UI; officials and accounts are
distinct; cross-association access is rejected.

---

### Phase 11 — Reports, backups, and restore

**Goal:** understand the records, export them, and recover from computer problems.

**Reports** (all locale-aware, Plan 04)

- Rider register
- Stage membership
- Membership transfers
- Welfare contributions
- Welfare cases and handovers
- Individual rider welfare history
- Disciplinary violations
- Fine collection
- Outstanding fines
- Motorcycle register

**Backups**

- Create backup (checkpoint WAL → copy DB).
- Choose destination.
- Restore backup.
- Verify integrity.
- Display backup history.
- Warn before restoring over newer data.
- **Delivered early:** `/storage` page with DB facts, SQLite pragmas/migrations/counts, and safe
  data-folder switching (encrypted SQLCipher export or `VACUUM INTO`, existing-target backup,
  `vault.json` copy, pointer update, restart). Full backup/restore remains.
- **Encryption at rest:** SQLCipher with a random DEK, Argon2id-wrapped password/recovery keys in
  `vault.json`, optional Windows DPAPI convenience, and plaintext-to-encrypted migration.

**Optional exports:** CSV, Excel, PDF.

**Completion criteria:** an association can read/export its records and restore the database safely.

---

### Phase 12 — Testing and Windows distribution

**Goal:** release quality, not just packaging.

> **Tooling not yet installed:** E2E desktop tests (e.g. WebdriverIO + tauri-driver) and
> `tauri-plugin-updater` are Phase 12 additions; do not block earlier phases on them.

**Testing**

- Rust unit tests.
- SQLite integration tests.
- React component tests.
- End-to-end desktop tests.
- Migration tests.
- Backup/restore tests.
- Permission tests.
- Offline operation tests.
- i18n key-parity and fallback tests.

**Distribution**

- Windows installer.
- Application icon and branding.
- Version management.
- Optional updater.
- Install/upgrade testing.
- User documentation.

**Completion criteria:** installs and works offline; upgrades preserve data; tests are green.

---

## 4. Milestones

| Release | Phases | Outcome |
| --- | --- | --- |
| **0.1** | 1–4 | Working foundation: DB, setup, association, stages, login |
| **0.2** | 5–7 | Complete membership management: riders, transfers, motorcycles |
| **0.3** | 8–10 | Main operations: welfare, discipline/fines, officials/permissions |
| **1.0** | 11–12 | Reports, backups, security, testing, installer |

---

## 5. First-week checklist (actual status)

The draft showed 0/10. In this repo, foundation work is already partly done.

- [x] Tauri 2 + React + TypeScript + Vite
- [x] npm + Biome (**npm**, not pnpm)
- [x] Tailwind CSS 4 + shadcn/ui
- [x] React Router + application layout
- [x] Feature-first Rust module skeleton + `ping`/`AppState`
- [x] SQLx + SQLite wired
- [x] Database initialization + migrations
- [x] Association, account, RBAC, settings, and audit tables
- [x] First-time setup wizard persisted (backend + UI + language selection)
- [ ] Offline startup + administrator login end-to-end UI smoke test (backend/UI implemented)

### Remaining tasks (recommended order)

1. Decide whether setup enforces one stage now or rider registration enforces it later.
2. Run an end-to-end UI smoke test: setup → login → logout → restart.
3. Replace the remaining in-memory stores with TanStack Query hooks as each domain lands.
4. Expand stage management (get/create/update/archive) in Phase 4.
5. Migrate remaining feature strings to i18n as each slice lands.

**First working milestone:** an app that opens offline, creates an association, creates its
administrator, and initializes SQLite correctly. Everything else builds on that.

---

## 6. Plan alignment decisions (resolve before Phase 2)

| Decision | Recommendation | Why |
| --- | --- | --- |
| Package manager | **npm** | Repo uses `package-lock.json`; switching adds risk |
| RBAC vs `User.role` | **RBAC adopted** (resolved) | `app_user` has no role; scoped `user_role` + permissions |
| Association transfers | **Defer** | One association per DB; needs a sync/transfer design |
| Table naming | **Singular** | Matches Plan 02 migrations |
| Migration tracking | **`_sqlx_migrations`** | SQLx-managed; no manual table |
| Language | **Setup step + Settings** | Plan 04; app preference, not association data |
| Photos | **Path in DB, file on disk** | Avoid bloating SQLite |
| Non-cash welfare | **`kind` + excluded from money totals** | Correct summaries |
| Stage-level rules | **Optional `stage_id`** | Draft requires scoping |
| Fine amounts | **Snapshot at issue** | Changing defaults must not rewrite history |
| Rider first membership | **`register_member` workflow owns rider + association/stage membership** | One atomic enrollment; no optional stage |
| Money | **Integer whole KES** | No floats/cents; avoids rounding bugs |
| Backend layout | **Feature-first** | Matches React features; commands centralized |

> Plans 01, 02, and 05 already reflect RBAC, feature-first layout, and integer KES.

---

## 7. Vertical slice rule (do this every phase)

Example: **Register a rider**

1. **Database** — `rider` + `association_membership` + `stage_membership` tables/indexes.
2. **Rust feature** — `features/riders/{model,dto,repository,service,error}.rs`.
3. **Workflow** — `application/workflows/register_member.rs` for the cross-feature transaction.
4. **Service** — validation, duplicate check, transaction, audit, authorization.
5. **Command** — expose `register_member` to Tauri.
6. **Frontend service** — `ipc("register_member", { input })`.
7. **Zod schema** — mirror Rust validation.
8. **React form** — build the UI with `t()` keys.
9. **Tests** — success, duplicate, invalid input, rollback.

Plan 05 contains the full worked example. Clone its shape for every domain.

---

## 8. Definition of done (every phase)

- [ ] Migration applied; constraints/indexes in place.
- [ ] Model, repository, service, command implemented and registered.
- [ ] Multi-step operations run in one transaction with audit rows.
- [ ] TS types, Zod schema, service, query keys, hooks.
- [ ] Page/route wired with loading/empty/error states.
- [ ] `en` + `sw` keys added (no hardcoded text).
- [ ] Dates/numbers use `Intl`; money uses KES.
- [ ] Rust tests + frontend tests pass.
- [ ] `cargo check`, `tsc --noEmit`, `npm run build`, `npm test` pass.

---

## 9. Risks and reminders

- **SQLx 0.8.6** is pinned by rustc 1.92; do not bump to 0.9.x until the toolchain reaches ≥1.94.
- **Vite 8** is deferred (`ERESOLVE` with `@vitejs/plugin-react@6`); stay on Vite 7.3.2.
- **Full Tauri builds** may fail with `0xc0000142`; use `CARGO_BUILD_JOBS=2`.
- **i18next / react-i18next** are installed (27.2.10 / 18.0.3); remaining domain strings still need
  migration as their feature slices land.
- **Swahili terminology** needs native-speaker/association review before release.
- **Do not build all 32 tables up front.** Add tables as each phase needs them.
- **Do not skip tests** to move faster; the transaction rules are where bugs hide.
