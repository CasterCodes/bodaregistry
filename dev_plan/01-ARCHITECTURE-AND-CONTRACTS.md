# 01 — Architecture & Shared Contracts

> Part of the Boda Registry delivery plan set.
> **This file is the contract that Plans 02 (Rust) and 03 (React) must both follow.**
> If a name, payload, or rule changes, change it here first.

---

## 1. Purpose

Boda Registry is a **Tauri 2 + React 19 + TypeScript + SQLite** desktop app for boda boda
associations. The architecture has three responsibilities:

| Layer | Owns | Must NOT own |
| --- | --- | --- |
| **React frontend** (`src/`) | UI, forms, tables, navigation, localization (i18n), user feedback | SQL, business rules, direct DB access |
| **Tauri/Rust backend** (`src-tauri/`) | Commands, business rules, transactions, filesystem, auth | Rendering, UI state, translated labels |
| **SQLite database** | Persistent association records | Application logic |

Data flow (always in this direction):

```
React component
  → feature hook (TanStack Query)
    → feature service (typed invoke wrapper)
      → Tauri command (thin)
        → service (business rules, transaction boundary)
          → repository (SQL only)
            → SQLite
```

React **never** executes SQL. `tauri-plugin-sql` has been removed; Rust owns the SQLCipher
database and all SQL.

---

## 2. Reality check (current repo)

The target structure below is adapted to what actually exists today.

| Item | Actual value |
| --- | --- |
| App name | **Boda Registry** |
| Tauri identifier | `com.bodaregistry.desktop` → default Windows data dir `%LOCALAPPDATA%\com.bodaregistry.desktop\` (custom data folder via `data-location.json`) |
| Package manager | **npm** (`package-lock.json`) — not pnpm |
| Tauri | 2.12.7 |
| React / Router | 19.3.1 / react-router 8.5.3 |
| Vite | 7.3.2 (Vite 8 deferred) |
| SQLx | 0.8.6 (rustc 1.92; 0.9 needs 1.94) |
| Languages | **English (`en`, default/fallback) + Kiswahili (`sw`)**, first-class from day one |
| Current frontend | `src/app`, `src/_components`, `src/components/ui`, `src/features/<Feature>.tsx`, `src/i18n`, `src/lib`, `src/stores`, `src/types`, `src/hooks` |
| Current backend | Feature-first skeleton: `features/`, `commands/`, `application/workflows/`, `shared/`, `infrastructure/{data_location,database}/`, `errors/`, `i18n/`, `state.rs`; `features/vault` gates the SQLCipher database; `features/storage` reports DB facts and safely switches the data folder with its keystore. |
| Current data | SQLCipher database (WAL, migrations, permission/admin-role seed) opened only after the vault is created or unlocked; setup, login, association, stage, settings, vault, and data-location flows read/write Rust. Remaining prototype pages still use the Zustand in-memory seed until their slices land. |

Current feature files:

```
src/features/
  auth/SplashScreen.tsx        backup/BackupRestore.tsx     connections/Connections.tsx
  dashboard/Dashboard.tsx      fines/Fines.tsx               motorcycles/Motorcycles.tsx
  officials/Officials.tsx      reports/Reports.tsx           riders/{RidersList,RiderDetails}.tsx
  settings/Settings.tsx        setup/SetupWizard.tsx         stages/Stages.tsx
  users/Users.tsx              welfare/Welfare.tsx
```

---

## 3. Target structure

### 3.1 Frontend (`src/`)

```
src/
├── app/                      # App shell
│   ├── App.tsx
│   ├── router.tsx
│   ├── providers.tsx
│   └── ProtectedRoute.tsx
├── assets/{images,icons,fonts}/
├── components/               # Shared, feature-agnostic
│   ├── ui/                   # shadcn primitives (already exists)
│   ├── layout/               # Sidebar, Header, AppLayout, LanguageSwitcher
│   ├── forms/                # shared field wrappers
│   ├── tables/               # shared DataTable, pagination
│   └── feedback/             # empty/error/loading states
├── features/                 # One folder per business domain
│   └── <domain>/
│       ├── components/
│       ├── pages/
│       ├── hooks/
│       ├── services/
│       ├── schemas/
│       ├── types/
│       └── index.ts
├── hooks/                    # shared hooks only
├── i18n/                     # i18next bootstrap + Intl formatting helpers
│   └── index.ts
├── lib/
│   ├── formatters/
│   ├── validators/
│   ├── constants/
│   ├── query-keys.ts
│   └── utils/
├── locales/                  # Translation resources (en = fallback)
│   ├── en/translation.json
│   └── sw/translation.json
├── services/                 # Tauri adapters (not business logic)
│   ├── ipc.ts                # typed invoke wrapper + error normalization
│   ├── preferences.ts        # language/theme persistence helpers
│   ├── backup.ts
│   ├── filesystem.ts
│   └── window.ts
├── stores/                   # Zustand: session/setup/UI/preferences only
├── types/                    # shared/cross-feature types
├── styles/                   # global CSS
└── main.tsx
```

**Domain folders** (must match Plan 02 module names exactly):
`associations`, `organizational-units`, `stages`, `riders`, `memberships`, `motorcycles`,
`welfare`, `discipline`, `fines`, `officials`, `users`, `reports`, `backups`, `dashboard`,
`storage`, `vault`, `settings`, `setup`, `auth`, `connections`.

### 3.2 Backend (`src-tauri/src/`)

```
src-tauri/
├── src/
│   ├── main.rs
│   ├── lib.rs                 # builder, plugin init, setup hook
│   ├── state.rs               # AppState { location, optional pool/key, session }
│   ├── commands/              # the only Tauri-aware layer; thin + centrally registered
│   │   ├── mod.rs             # register() -> invoke_handler list
│   │   ├── auth.rs            # get_setup_status, complete_setup, login, logout, get_current_user
│   │   ├── associations.rs  organizational_units.rs  stages.rs
│   │   ├── riders.rs        memberships.rs          motorcycles.rs
│   │   ├── welfare.rs       discipline.rs           fines.rs
│   │   ├── officials.rs     users.rs                reports.rs
│   │   ├── backups.rs       audit.rs                dashboard.rs
│   │   ├── storage.rs       # get_storage_info, switch_data_location
│   │   ├── vault.rs         # get_vault_status, create/protect/unlock/lock vault
│   │   └── settings.rs
│   ├── features/              # one folder per business domain
│   │   ├── auth/              # authentication + authorization + password helpers
│   │   │   ├── authorization.rs  error.rs  model.rs
│   │   │   ├── password.rs       repository.rs  service.rs
│   │   ├── associations/  organizational_units/  stages/
│   │   ├── riders/        memberships/          motorcycles/
│   │   ├── welfare/       discipline/           fines/
│   │   ├── officials/     users/                reports/
│   │   ├── backups/       audit/                dashboard/
│   │   ├── storage/       # DB facts + safe data-folder switch
│   │   ├── vault/         # SQLCipher lifecycle, keystore, DPAPI, migration
│   │   └── settings/
│   ├── application/
│   │   └── workflows/         # multi-domain use cases only
│   │       ├── setup.rs       # atomic first-run setup
│   │       └── register_member.rs
│   ├── infrastructure/        # technical concerns, not business domains
│   │   ├── mod.rs
│   │   ├── data_location.rs   # default/custom data-folder resolution
│   │   └── database/          # connection, migrations, permission seed
│   │       └── mod.rs  connection.rs  migrations.rs  seed.rs
│   ├── shared/                # reusable primitives; never imports features
│   │   ├── ids.rs  time.rs  money.rs  pagination.rs  validation.rs
│   ├── errors/
│   │   └── mod.rs             # AppError umbrella + DomainError trait
│   └── i18n/
│       └── report_labels.rs   # en/sw labels for generated reports
├── migrations/                # 0001_init.sql, 0002_setup.sql, ... (central + ordered)
├── capabilities/{default.json,desktop.json}
├── Cargo.toml
└── tauri.conf.json
```

**Backend dependency rules**

1. `commands/` may call `application/workflows` and `features/<domain>/service.rs`.
2. Application workflows may coordinate multiple feature services/repositories.
3. Feature services may use their own repositories plus `shared`, `infrastructure`, and
   `features::auth`.
4. Features must not import `commands/` or any Tauri type.
5. Repositories must not call repositories from unrelated domains.
6. `infrastructure/` and `shared/` must not import feature modules.
7. `features::auth` must never depend on a business feature.
8. Migrations stay in the central `src-tauri/migrations/` directory.

**Visibility:** use Rust modules to enforce boundaries. Keep repositories, models, and helpers
private to the feature (`pub(super)` / `pub(crate)`); export only the services, DTOs, and errors other
modules need. Commands are the only functions marked `#[tauri::command]`. Do not mark everything
`pub` for import convenience, and do not split features into separate crates at this stage.

---

## 4. Shared domain model

All entities use **UUID v4 string IDs**, **RFC 3339 timestamps** (`time` crate), and belong to an
**association** unless marked installation-scoped.

| Entity | Owner | Key fields | Notes |
| --- | --- | --- | --- |
| `Association` | installation | id, name, county, subCounty, phone, officeLocation | One per database |
| `OrganizationalUnit` | association | id, parentId, level (`county`/`subcounty`/`stage`), name | Optional hierarchy |
| `Stage` | association | id, unitId?, name, code | Current stage context |
| `Rider` | installation | id, firstName, lastName, phone, nationalId?, status, archivedAt? | Person identity only; membership is separate |
| `AssociationMembership` | association | id, riderId, associationId, startedAt, endedAt?, status | **One active per rider** |
| `StageMembership` | association | id, membershipId, stageId, startedAt, endedAt?, status | **One active stage per membership**; history preserved |
| `Motorcycle` | association | id, regNo, make?, model?, ownerRiderId?, status | Registration/assignment is separate from rider identity |
| `WelfareCase` | association | id, riderId, incident, openedAt, closedAt?, status | |
| `WelfareContribution` | association | id, caseId, contributorType (`rider`/`external`), riderId?, externalName?, amountKes, method, contributedAt | |
| `WelfareHandover` | association | id, caseId, amountKes, handedAt, notes? | |
| `DisciplineRule` | association | id, name, amountKes, active | |
| `Violation` | association | id, riderId, ruleId, occurredAt, notes? | |
| `Fine` | association | id, riderId, ruleId?, amountKes, issuedAt, status (`pending`/`partial`/`paid`/`appealed`/`waived`) | |
| `FinePayment` | association | id, fineId, amountKes, method, paidAt, reference? | |
| `Appeal` | association | id, fineId, reason, status, decidedAt? | |
| `Official` | association | id, userId?, title, appointedAt, endedAt? | Title is an official post, not a login role |
| `User` | installation | id, username, displayName, phone?, status, passwordHash, lastLoginAt? | Argon2id hash only; **no `role` column** |
| `Role` | installation | id, code, name, description, isBuiltin | Named role; assign per scope via `UserRole` |
| `Permission` | installation | id, code, description | Global catalog; codes are `resource:action` |
| `UserRole` | association scope | id, userId, roleId, associationId, stageId? | A user may hold different roles per scope |
| `RolePermission` | installation | roleId, permissionId | Composite key |
| `AssociationSettings` | association | associationId, rulesJson, backupPrefsJson | **Not** language/theme |
| `AuditLog` | association | id, associationId, actorUserId?, action, entityType, entityId, payloadJson?, createdAt | Append-only |
| `Installation` | installation | id, associationId, machineId, appVersion, createdAt | Sync boundary |
| `ApplicationPreference` | installation/user | language (`en`/`sw`), theme, sidebarCollapsed | **Not** association data |

> **RBAC decision (resolved):** Phase 2 adopts `role`, `permission`, `user_role`, and
> `role_permission`. `User.role` is removed. Permissions are functional (`rider:create`); stage-level
> visibility is an additional scope check, not a separate permission per stage.

### Conventions (non-negotiable)

- **Money = integer whole Kenyan shillings** (`amount_kes` in DB, `amountKes` in IPC). Never
  floats. Formatting is UI/report-only and must not change the stored value. Moving to minor units
  requires a documented migration.
- **IDs = UUID v4** strings.
- **Timestamps = RFC 3339** strings over IPC; stored as TEXT (ISO-8601) in SQLite.
- **Soft delete**: prefer `archived_at` / `status` over hard deletes for riders, stages, rules.
- **Association vs installation**: a database belongs to an association; an installation belongs to
  a computer. Keep this split so USB/LAN/cloud sync can be added later without redesign.

### Localization (i18n) contract

> Full language plan: **Plan 04 — Languages & Localization**.
- **Languages:** English (`en`, default and fallback) and **Kiswahili (`sw`)**, first-class.
- **Language is an application preference**, not an association setting. It is persisted locally
  (Zustand persist → `localStorage`, mirrored to the store plugin if needed) and survives restarts.
- **No hardcoded user-facing strings.** All UI text comes from `t("namespace.key")`.
- **DB stores stable identifiers/codes, never translated labels.** Example: store
  `welfare_case` / `status = "pending"`, not "Kesi ya ustawi".
- **Formatting** uses `Intl` with the selected locale: dates/numbers via `Intl.DateTimeFormat` /
  `Intl.NumberFormat`, currency **KES**.
- **Reports** accept a `locale` argument; labels are translated, business data is unchanged.
- **Errors** return stable `code`s; the UI maps codes to translated messages. Rust messages are
  English fallback only.
- **Extensible:** adding another Kenyan language (Dholuo, Kikuyu, Kalenjin, Luhya, …) means adding
  `src/locales/<code>/translation.json` + a selector entry — no structural change.
- Terminology must be reviewed with actual Kenyan association officials before release.

### Authentication and authorization contract

- `features/auth` owns login/logout/session, password verification, and authorization.
- `features/users` owns administrator account CRUD and role assignment. Officials remain separate.
- The backend is the source of truth. The frontend may hide UI by permission, but never enforces it.
- Commands derive the acting `associationId` from the verified session/actor. Never trust an
  association id supplied by React for authorization.
- A user may have multiple association scopes. Each `AssociationAccess` carries an optional stage
  scope and its own permission set.
- Permission codes are centralized in `features::auth::authorization::Permission`, use the
  `resource:action` form, and are synced into the `permission` table at startup.
- `AuthorizedActor` is constructible only inside `features::auth`. Domain services accept it rather
  than raw user/association fields.
- Bootstrap commands (`get_setup_status`, `complete_setup`, `login`) are unauthenticated only
  before setup completes; `complete_setup` creates the association, initial stages, first admin,
  admin role assignment, and settings in one transaction. Afterwards it returns
  `AUTH_SETUP_COMPLETE`.
- Every mutation writes an `audit_log` row with the actor in the same transaction.

---

## 5. IPC contract

### 5.1 Naming

- Command names: `<verb>_<domain>` (e.g. `list_riders`, `create_rider`, `transfer_rider`).
- One Rust command module per domain; one frontend service per domain.
- Rust fields: `snake_case`. IPC payloads/JSON: `camelCase` via `#[serde(rename_all = "camelCase")]`.
- DB columns: `snake_case`.

### 5.2 Command catalogue (single source of truth)

| Domain | Commands |
| --- | --- |
| auth | `get_setup_status`, `complete_setup`, `login`, `logout`, `get_current_user` |
| associations | `get_association` (setup creates the first association atomically; `update_association` lands with profile editing) |
| organizational-units | `list_units`, `create_unit`, `update_unit`, `delete_unit` |
| stages | `list_stages` (Phase 3; `get_stage`, `create_stage`, `update_stage`, `archive_stage` in Phase 4) |
| riders | `list_riders`, `get_rider`, `create_rider`, `update_rider`, `archive_rider` |
| memberships | `register_member`, `list_memberships`, `transfer_rider`, `end_membership` |
| motorcycles | `list_motorcycles`, `get_motorcycle`, `create_motorcycle`, `update_motorcycle`, `assign_motorcycle` |
| welfare | `list_welfare_cases`, `get_welfare_case`, `create_welfare_case`, `add_welfare_contribution`, `record_welfare_handover`, `close_welfare_case` |
| discipline | `list_rules`, `create_rule`, `update_rule`, `record_violation` |
| fines | `list_fines`, `get_fine`, `create_fine`, `record_fine_payment`, `create_appeal`, `decide_appeal` |
| officials | `list_officials`, `appoint_official`, `end_official_term` |
| users | `list_users`, `create_user`, `update_user`, `deactivate_user`, `assign_role`, `remove_role` |
| roles | `list_roles`, `create_role`, `update_role`, `delete_role` |
| reports | `generate_report(locale)`, `export_report(locale)` |
| backups | `create_backup`, `list_backups`, `restore_backup` |
| audit | `list_audit_log` |
| dashboard | `get_dashboard_summary` |
| storage | `get_storage_info`, `switch_data_location` (DB facts + data-folder pointer; copies `vault.json`; restart required) |
| vault | `get_vault_status`, `create_vault`, `protect_existing_vault`, `unlock_vault`, `lock_vault` (pre-login database gate) |
| settings | `get_settings`, `update_settings` (association settings — not language) |

> Language is an application preference and is **not** sent to association settings commands.
> Report commands accept `locale` because generated labels must match the user's choice.
> Authorization scopes are derived from the verified session; `associationId` is not an
> authorization input from React. `login`/bootstrap commands are unauthenticated only before setup.

### 5.3 Payload shapes

**List request** (every `list_*`):

```ts
interface ListParams {
  page: number;        // 1-based
  pageSize: number;    // default 20, max 100
  search?: string;
  stageId?: string;
  status?: string;
  sortBy?: string;
  sortDir?: "asc" | "desc";
}
```

**List response**:

```ts
interface Page<T> {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
}
```

**Mutation**: `invoke<Entity>("create_rider", { input })` where `input` is a typed object.
**Detail**: `invoke<Entity>("get_rider", { id })`.

### 5.4 Errors

Domain errors live in `features/<domain>/error.rs` and implement `DomainError` (`code()` plus a
safe `public_message()`). `AppError` composes them and is the **only** error representation that
crosses the IPC boundary:

```json
{ "code": "RIDER_PHONE_CONFLICT", "message": "A rider with this phone number already exists." }
```

- Codes are stable, language-independent, and domain-specific (`AUTH_FORBIDDEN`,
  `RIDER_NOT_FOUND`, `WELFARE_HANDOVER_EXCEEDS_BALANCE`, `FINE_OVERPAYMENT`, …).
- Infrastructure codes remain `DATABASE`, `IO`, and `INTERNAL`, with generic public messages.
- The UI maps `code` to a translated message. `message` is an English fallback.
- Never serialize raw SQL errors, filesystem paths, password details, or internal debug data.

### 5.5 Example (contract in practice)

```ts
// src/services/ipc.ts
import { invoke } from "@tauri-apps/api/core";
export async function ipc<T>(command: string, args?: Record<string, unknown>): Promise<T> {
  try {
    return await invoke<T>(command, args);
  } catch (e) {
    throw normalizeAppError(e); // -> { code, message }
  }
}
```

```rust
// src-tauri/src/commands/riders.rs
#[tauri::command]
pub async fn list_riders(
    state: tauri::State<'_, AppState>,
    params: ListParams,
) -> Result<Page<Rider>, AppError> {
    let actor = crate::features::auth::authorization::authorize(
        &state,
        Permission::RiderRead,
    )
    .await?;

    crate::features::riders::service::list(&state.pool, &actor, params).await
}
```

---

## 6. Transaction boundaries (non-negotiable)

These operations **must** run inside one `sqlx::Transaction`:

| Operation | Owner | Steps in the same transaction |
| --- | --- | --- |
| `register_member` | `application/workflows` | validate/reuse rider → insert association membership → insert stage membership → audit |
| `transfer_rider` | `memberships` | verify active association membership → end current stage membership → insert new stage membership → audit |
| `end_membership` | `memberships` | verify → end stage membership(s) → end association membership → audit |
| `create_rider` (identity only) | `riders` | insert rider → audit |
| `add_welfare_contribution` | `welfare` | verify case open → insert contribution → audit |
| `record_welfare_handover` | `welfare` | verify case → insert handover → update case → audit |
| `record_fine_payment` | `fines` | lock fine → compute outstanding → reject overpayment → insert payment → update fine status → audit |
| `create_fine` | `fines` | insert fine → (optional) violation → audit |
| `restore_backup` | `backups` | validate file → backup current → replace DB → audit |
| `appoint_official` | `officials` | end overlapping term → insert appointment → audit |

If any step fails, the whole transaction rolls back. A transaction involving one feature stays in
that feature's service; a genuinely multi-domain transaction lives in `application/workflows`.

---

## 7. Business rules to enforce in Rust

1. A rider has **at most one active association membership** and at most one active stage
   membership per association membership (DB partial unique indexes + service checks).
2. A transfer or end preserves old memberships (`ended_at` set) — history is never deleted.
3. A welfare contribution must reference an **open** case in the same association.
4. A handover cannot exceed the case's collected balance.
5. A fine payment cannot exceed the outstanding balance unless explicitly allowed.
6. Paid/partial status is derived from payments, not hand-edited.
7. Usernames are unique per installation; passwords are **Argon2id** hashes only.
8. Every mutation writes an `audit_log` row with actor, action, entity, timestamp.
9. All cross-association access is rejected. Services filter by the `association_id` from the
   verified `AuthorizedActor`, never by a value supplied by React.
10. **Never persist translated labels**; store stable codes/identifiers and translate in the UI.
11. Permission checks are functional and backend-enforced. Hiding a button in React is not
    authorization.
12. A user may hold different roles/permissions in different association scopes; authorization is
    resolved per scope, not globally.

---

## 8. How the plans connect

Work is delivered as **vertical slices**, one domain at a time. Each slice touches the core plans
(02 Rust, 03 React) and the cross-cutting language plan (04); Plan 05 is the worked example.

> The recommended 12-phase build order and milestones are in **phases.md**.

| Slice | Plan 02 (Rust) | Plan 03 (React) | Done when |
| --- | --- | --- | --- |
| S0 Foundation | feature-first skeleton, `shared`, `AppError`, DB init, migrations, RBAC schema, command registration | restructure, `ipc.ts`, query keys, shared table/feedback, **i18n bootstrap (en/sw)** | App boots, DB created, permissions seeded, `get_settings` round-trips |
| S1 Association/Stages | association, units, stages features; setup bootstrap | setup wizard (incl. language), associations, stages pages | Create org + stages persisted; language chosen at setup |
| S2 Auth/First admin | login/logout/session, first admin, `AuthorizedActor`, scope checks | login, route guards, `useAuth`/`useCan` | Admin can sign in; unauthenticated access rejected |
| S3 Riders/Memberships | riders identity + association/stage memberships; `register_member` workflow; **reference in Plan 05** | riders list/detail/form, transfer dialog; i18n keys | Rider CRUD + registration/transfer works, history preserved |
| S4 Motorcycles | motorcycle feature | motorcycles page | Register/assign motorcycle |
| S5 Welfare | welfare cases/contributions/handovers | welfare pages/forms | Contributions + handover with balance rules |
| S6 Discipline/Fines | rules, violations, fines, payments, appeals | discipline + fines pages | Payment cannot exceed balance |
| S7 Officials/Users | officials, users, role assignment | officials, users, roles UI | Officials + account administration with RBAC |
| S8 Reports/Backups | reports (locale-aware), backups, audit | reports (language selector), backup/restore | Export + backup/restore works in both languages |
| S9 Hardening | Rust tests, indexes, tracing | Vitest tests, error states | Tests green, no dead sample data |

**Rule:** a domain is not "done" until its Rust command, React service, hook, page, and route all
exist and the end-to-end path works against SQLite.

---

## 9. Definition of done (every slice)

- [ ] Migration added and applied (`sqlx::migrate!`).
- [ ] Feature folder implements model/DTO/repository/service/error as needed.
- [ ] Command is thin, registered in `commands::mod.rs`, and returns `AppError`.
- [ ] Authorization is enforced in the command/service with the verified `AuthorizedActor`.
- [ ] Business rules are enforced in the service, inside a transaction where required.
- [ ] Cross-domain transactions live in `application/workflows`; single-domain transactions stay
      in the feature service.
- [ ] Audit row is written for mutations in the same transaction.
- [ ] Typed TS service + TanStack Query hook in the feature folder.
- [ ] Page/route wired; loading/empty/error states handled.
- [ ] Zod schema mirrors Rust validation.
- [ ] **All user-facing strings via `t()`; `en` and `sw` keys exist (no hardcoded text).**
- [ ] Rust test (with `tempfile` SQLite) for the core rule.
- [ ] `cargo check`, `tsc --noEmit`, `npm run build` pass.

---

## 10. Conventions

- **File naming:** kebab-case for new feature files (`rider-table.tsx`); existing PascalCase files may
  be renamed **only when that feature is migrated** (no big-bang rename).
- **Barrel exports:** each feature exposes `index.ts`; import via `@/features/riders`.
- **No cross-feature imports of internals**; share via `components/`, `lib/`, `services/`, `types/`.
- **Backend features are self-contained**: models, DTOs, SQL, errors, validation, and tests live in
  the feature folder; only `commands/`, `application/workflows/`, and shared infrastructure live
  outside.
- **No business logic in components**; put it in Rust services and feature hooks.
- **No `any`**; types come from feature `types/` and shared `types/`.
- **Query state vs client state:** TanStack Query = data from Rust; Zustand = session/setup/UI only.
- **i18n:** namespaced keys (`common.*`, `navigation.*`, `riders.*`, `validation.*`, `errors.*`);
  English is the fallback; never concatenate translated fragments into sentences.
