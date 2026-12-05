# 05 — Rider Feature Example (complete vertical slice)

> Reference implementation of **one domain, end to end**, following Plans 01–04.
> Use it as the template for stages, motorcycles, welfare, fines, etc.
>
> **Status:** authoritative blueprint, not copy-paste. It reflects the feature-first backend,
> `AuthorizedActor` authorization, rider/membership separation, domain errors, and integer KES
> money.

---

## 1. Scope

Member registration covers:

- Register a person as a rider and enroll them in an association + first stage.
- List/search/paginate riders, filtered by status and stage.
- View/edit rider identity.
- Transfer stage or end membership while preserving history.
- Archive rider (soft delete), closing active memberships.
- English and Kiswahili labels; KES formatting via `Intl`.

A **rider is identity only**. Association membership and stage membership are separate records with
history. A motorcycle remains a separate domain and is not a rider column.

---

## 2. Contract alignment

| Concern | Authoritative contract |
| --- | --- |
| Register | `register_member` command → `application/workflows::register_member` |
| Identity-only edit | `create_rider`, `update_rider`, `archive_rider` in `features/riders` |
| Membership | `association_membership` + `stage_membership` in `features/memberships` |
| Scoping | `associationId` comes from `AuthorizedActor`, never from React |
| Errors | `Result<T, AppError>`; stable domain codes such as `RIDER_PHONE_CONFLICT` |
| Money | integer whole KES (`amountKes`); no floats or cents |
| Files | feature-first backend; kebab-case React files under `src/features/riders` |

---

## 3. Flow

```
RegisterMemberPage
  → useRegisterMember (TanStack Query mutation)
    → riderService.register(input)
      → ipc("register_member", { input })
        → commands::memberships::register_member
          → authorize(Permission::MembershipCreate)
          → workflows::register_member (single transaction)
            → validate phone/name + reuse or insert rider
            → insert association_membership
            → insert stage_membership
            → audit_log
          → commit
  → invalidate qk.riders.all + qk.memberships.all
  → navigate("/riders")
```

`rider_repository` never sees an `association_id` for the rider row. The workflow uses the actor's
association scope for memberships and audit.

---

## 4. Development phase plan (R0–R7)

| Phase | Goal | Backend | Frontend | Exit criterion |
| --- | --- | --- | --- | --- |
| **R0** | Schema | `0002_riders_memberships.sql` | — | Migration applies; active-unique indexes exist |
| **R1** | Models/DTOs | `features/riders/{model,dto}.rs`, `features/memberships/{model,dto}.rs` | — | `cargo check` clean |
| **R2** | Repositories | `features/{riders,memberships,audit}/repository.rs` | — | Queries compile against temp DB |
| **R3** | Services/workflow | rider/membership services + `application/workflows/register_member.rs` | — | Rust tests for rules/rollback pass |
| **R4** | Commands | thin authorization + calls; register in `commands/mod.rs` | — | `invoke("list_riders")` works in a scratch call |
| **R5** | Data layer | — | types, Zod, service, query keys, hooks | `tsc --noEmit` clean |
| **R6** | UI | — | table, search, form, details, routes | End-to-end register/list/edit works |
| **R7** | i18n + verify | — | `en`/`sw` keys, formatting, tests | `cargo test`, `npm test`, `npm run build` pass |

**Sequencing rules**

- R0–R4 are backend-only; verify with `cargo test` before touching React.
- R5 is data-only; no JSX yet.
- R6 adds UI against the real commands (no mock data).
- R7 adds translations and tests last.
- Each phase ends with a verification command; never batch phases and hope.

---

## 5. Phase R0 — Migration

`src-tauri/migrations/0002_riders_memberships.sql`:

```sql
PRAGMA foreign_keys = ON;

-- Identity only: a rider can exist before/without membership.
CREATE TABLE rider (
  id          TEXT PRIMARY KEY,
  first_name  TEXT NOT NULL,
  last_name   TEXT NOT NULL,
  phone       TEXT NOT NULL,
  national_id TEXT,
  status      TEXT NOT NULL DEFAULT 'active'
              CHECK (status IN ('active','inactive','suspended')),
  archived_at TEXT,
  created_at  TEXT NOT NULL,
  updated_at  TEXT NOT NULL
);

CREATE UNIQUE INDEX ux_rider_phone
  ON rider(phone)
  WHERE archived_at IS NULL;

CREATE TABLE association_membership (
  id             TEXT PRIMARY KEY,
  association_id TEXT NOT NULL REFERENCES association(id),
  rider_id       TEXT NOT NULL REFERENCES rider(id),
  started_at     TEXT NOT NULL,
  ended_at       TEXT,
  status         TEXT NOT NULL DEFAULT 'active'
                 CHECK (status IN ('active','ended')),
  created_at     TEXT NOT NULL,
  updated_at     TEXT NOT NULL
);

CREATE UNIQUE INDEX ux_association_membership_active
  ON association_membership(rider_id)
  WHERE ended_at IS NULL;

CREATE INDEX ix_association_membership_assoc
  ON association_membership(association_id, created_at);

CREATE TABLE stage_membership (
  id                       TEXT PRIMARY KEY,
  association_id           TEXT NOT NULL REFERENCES association(id),
  association_membership_id TEXT NOT NULL REFERENCES association_membership(id),
  stage_id                 TEXT NOT NULL REFERENCES stage(id),
  started_at               TEXT NOT NULL,
  ended_at                 TEXT,
  status                   TEXT NOT NULL DEFAULT 'active'
                           CHECK (status IN ('active','ended')),
  created_at               TEXT NOT NULL,
  updated_at               TEXT NOT NULL
);

CREATE UNIQUE INDEX ux_stage_membership_active
  ON stage_membership(association_membership_id)
  WHERE ended_at IS NULL;

CREATE INDEX ix_stage_membership_stage
  ON stage_membership(stage_id, ended_at);
```

`audit_log` already exists from the foundation migration. The partial unique indexes are the last
line of defence; services also check so users get a domain error instead of a raw DB error.

---

## 6. Phase R1 — Models and DTOs

`src-tauri/src/features/riders/model.rs`:

```rust
use serde::{Deserialize, Serialize};

#[derive(Debug, Clone, Serialize, Deserialize, sqlx::FromRow)]
#[serde(rename_all = "camelCase")]
pub struct Rider {
    pub id: String,
    pub first_name: String,
    pub last_name: String,
    pub phone: String,
    pub national_id: Option<String>,
    pub status: String,
    pub created_at: String,
    pub updated_at: String,
}
```

`src-tauri/src/features/riders/dto.rs`:

```rust
#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct RegisterMemberInput {
    pub first_name: String,
    pub last_name: String,
    pub phone: String,
    pub national_id: Option<String>,
    pub stage_id: String,
}

#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct UpdateRiderInput {
    pub first_name: String,
    pub last_name: String,
    pub phone: String,
    pub national_id: Option<String>,
    pub status: String,
}

#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ListRidersParams {
    #[serde(flatten)]
    pub page: crate::shared::pagination::ListParams,
    pub stage_id: Option<String>,
    pub status: Option<String>,
}
```

Shared types live in `src-tauri/src/shared/pagination.rs` (`ListParams`, `Page<T>`, `SortDir`) and
`src-tauri/src/shared/validation.rs`.

Membership models live in `features/memberships/model.rs` (`AssociationMembership`,
`StageMembership`). Audit lives in `features/audit/`.

> `serde(rename_all = "camelCase")` makes IPC camelCase while `FromRow` maps snake_case DB columns.
> Do not rename DB columns.

---

## 7. Phase R2 — Repositories

Repositories contain SQL only and are private to their feature unless a workflow coordinates them.

`src-tauri/src/features/riders/repository.rs`:

- `insert(conn, &Rider)`
- `find_active_by_phone(conn, phone) -> Option<Rider>`
- `get(conn, id) -> Option<Rider>`
- `list(conn, &ListRidersParams) -> Page<Rider>` using a `LEFT JOIN` through
  `association_membership`/`stage_membership` for stage filtering, a sort whitelist, and clamping
  `pageSize` to 1..=100
- `update(conn, &Rider)`
- `archive(conn, id, now) -> rows_affected`

`src-tauri/src/features/memberships/repository.rs`:

- `insert_association(conn, id, association_id, rider_id, now)`
- `insert_stage(conn, id, association_id, association_membership_id, stage_id, now)`
- `find_active_for_rider(conn, rider_id) -> Option<AssociationMembership>`
- `end_stage(conn, association_membership_id, now)`
- `end_association(conn, membership_id, now)`
- `stage_exists(conn, association_id, stage_id) -> bool`

`src-tauri/src/features/audit/repository.rs`:

- `log(conn, association_id, actor_user_id, action, entity_type, entity_id, payload, now)`

SQL rules:

- Bind values; never interpolate user input.
- Whitelist `sortBy`; otherwise return a validation error with a stable code.
- Filter by `association_id` supplied by the workflow/service, never by the client.
- Map `sqlx::Error` into `AppError::Database`; domain conflicts map to feature errors.

---

## 8. Phase R3 — Services and workflow

### 8.1 Rider identity service

`src-tauri/src/features/riders/service.rs`:

- `list`, `get`, `update`, `archive` take the `AuthorizedActor` and use its association scope only
  where membership data is joined.
- Normalize names/phone; validate non-empty names and a minimum phone length.
- Update rejects duplicate active phone as `RIDER_PHONE_CONFLICT`.
- Archive closes active memberships in one transaction and writes audit.

### 8.2 Membership service

`src-tauri/src/features/memberships/service.rs`:

- `transfer(actor, rider_id, target_stage_id)` in one transaction: verify actor scope → verify
  active association membership → verify target stage → end current stage membership → insert new
  stage membership → audit.
- `end(actor, rider_id)` ends the active stage membership and association membership, preserving
  rows.
- Emits `MEMBERSHIP_STAGE_INVALID` / `MEMBERSHIP_ALREADY_ACTIVE` / `MEMBERSHIP_NOT_FOUND` codes.

### 8.3 Registration workflow

`src-tauri/src/application/workflows/register_member.rs`:

```rust
pub async fn execute(
    pool: &SqlitePool,
    actor: &AuthorizedActor,
    association_id: &str, // resolved by the command from actor scope
    input: RegisterMemberInput,
) -> Result<Rider, AppError> {
    // 1. normalize + validate
    // 2. reuse an unarchived rider by phone, or insert a new identity
    // 3. insert association_membership
    // 4. insert stage_membership
    // 5. audit_log with actor.user_id
    // all inside one sqlx::Transaction
}
```

The workflow owns the cross-feature transaction. It calls features' repositories directly because
it is explicitly coordinating them; feature services never call each other.

### 8.4 Domain errors

`features/riders/error.rs` and `features/memberships/error.rs` implement `DomainError`:

- `RIDER_PHONE_CONFLICT`
- `RIDER_NOT_FOUND`
- `RIDER_INVALID`
- `MEMBERSHIP_NOT_FOUND`
- `MEMBERSHIP_STAGE_INVALID`
- `MEMBERSHIP_ALREADY_ACTIVE`

`AppError` composes them via `From`; only `AppError` leaves IPC.

---

## 9. Phase R4 — Commands

`src-tauri/src/commands/riders.rs`:

```rust
#[tauri::command]
pub async fn list_riders(
    state: tauri::State<'_, AppState>,
    params: ListRidersParams,
) -> Result<Page<Rider>, AppError> {
    let actor = crate::features::auth::authorization::authorize(
        &state,
        Permission::RiderRead,
    )
    .await?;
    crate::features::riders::service::list(&state.pool, &actor, params).await
}
```

`src-tauri/src/commands/memberships.rs`:

```rust
#[tauri::command]
pub async fn register_member(
    state: tauri::State<'_, AppState>,
    input: RegisterMemberInput,
) -> Result<Rider, AppError> {
    let actor = crate::features::auth::authorization::authorize(
        &state,
        Permission::MembershipCreate,
    )
    .await?;
    let association_id = actor.primary_association_id()?;
    crate::application::workflows::register_member::execute(
        &state.pool, &actor, association_id, input,
    )
    .await
}
```

Rules:

- Commands are thin: authorize → resolve scope from actor → call service/workflow.
- Never accept `associationId` as an authorization input.
- Register all commands in `commands/mod.rs` via `generate_handler![...]`.
- Return `Result<T, AppError>` only.

---

## 10. Phase R5 — Frontend data layer

`src/features/riders/types/rider.ts`:

```ts
export type RiderStatus = "active" | "inactive" | "suspended";

export interface Rider {
  id: string;
  firstName: string;
  lastName: string;
  phone: string;
  nationalId: string | null;
  status: RiderStatus;
  createdAt: string;
  updatedAt: string;
}

export interface RegisterMemberInput {
  firstName: string;
  lastName: string;
  phone: string;
  nationalId?: string;
  stageId: string;
}

export interface ListRidersParams {
  page: number;
  pageSize: number;
  search?: string;
  stageId?: string;
  status?: RiderStatus;
}
```

`src/features/riders/services/rider-service.ts`:

```ts
import { ipc } from "@/services/ipc";
import type { Page } from "@/types/pagination";
import type { ListRidersParams, RegisterMemberInput, Rider } from "../types/rider";

export const riderService = {
  list: (params: ListRidersParams) => ipc<Page<Rider>>("list_riders", { params }),
  get: (id: string) => ipc<Rider>("get_rider", { id }),
  register: (input: RegisterMemberInput) => ipc<Rider>("register_member", { input }),
  update: (id: string, input: UpdateRiderInput) => ipc<Rider>("update_rider", { id, input }),
  archive: (id: string) => ipc<void>("archive_rider", { id }),
  transfer: (riderId: string, stageId: string) =>
    ipc<void>("transfer_rider", { riderId, stageId }),
};
```

- Zod schema mirrors Rust validation.
- Query keys are centralized in `src/lib/query-keys.ts` (`qk.riders.all`, `.list(params)`, `.detail(id)`,
  `qk.memberships.all`).
- Hooks: `useRiders`, `useRider`, `useRegisterMember`, `useUpdateRider`, `useArchiveRider`,
  `useTransferRider`.
- Components never call `invoke` directly.
- Errors use `errorKey(err)` and translated `errors.<CODE>`.

---

## 11. Phase R6 — UI

Feature folder:

```
src/features/riders/
├── components/rider-status-badge.tsx
├── components/rider-table.tsx
├── components/rider-form.tsx
├── pages/riders-page.tsx
├── pages/register-member-page.tsx
├── pages/rider-details-page.tsx
├── schemas/rider-schema.ts
├── services/rider-service.ts
├── types/rider.ts
├── hooks/
└── index.ts
```

Requirements:

- Table: search, status/stage filters, pagination, loading/empty/error states.
- Form: inline validation, duplicate-phone error from `RIDER_PHONE_CONFLICT`.
- Details: identity + current membership; transfer dialog for stage.
- Archive confirms and explains history is preserved.
- All user-facing strings via `t()`; `en` and `sw` keys both exist.
- Dates/numbers via `Intl`; currency is KES.

---

## 12. Phase R7 — i18n keys and tests

### 12.1 English keys (`src/locales/en/translation.json`, rider slice)

```json
{
  "riders": {
    "title": "Riders",
    "register": "Register member",
    "search": "Search by name or phone",
    "empty": "No riders yet",
    "fields": {
      "firstName": "First name",
      "lastName": "Last name",
      "phone": "Phone",
      "nationalId": "National ID",
      "stage": "Stage",
      "status": "Status"
    },
    "actions": {
      "view": "View",
      "edit": "Edit",
      "archive": "Archive",
      "transfer": "Transfer stage"
    }
  },
  "errors": {
    "RIDER_PHONE_CONFLICT": "A rider with this phone number already exists.",
    "RIDER_NOT_FOUND": "Rider not found.",
    "MEMBERSHIP_ALREADY_ACTIVE": "This rider already has an active membership.",
    "AUTH_FORBIDDEN": "You do not have permission to perform this action."
  }
}
```

### 12.2 Kiswahili keys (`src/locales/sw/translation.json`, rider slice)

```json
{
  "riders": {
    "title": "Wanachama",
    "register": "Sajili mwanachama",
    "search": "Tafuta kwa jina au simu",
    "empty": "Hakuna wanachama bado",
    "fields": {
      "firstName": "Jina la kwanza",
      "lastName": "Jina la mwisho",
      "phone": "Simu",
      "nationalId": "Kitambulisho",
      "stage": "Kituo",
      "status": "Hali"
    },
    "actions": {
      "view": "Tazama",
      "edit": "Hariri",
      "archive": "Weka kwenye kumbukumbu",
      "transfer": "Hamisha kituo"
    }
  },
  "errors": {
    "RIDER_PHONE_CONFLICT": "Mwanachama mwenye namba hii ya simu tayari yupo.",
    "RIDER_NOT_FOUND": "Mwanachama haipatikani.",
    "MEMBERSHIP_ALREADY_ACTIVE": "Mwanachama huyu tayari ana uanachama hai.",
    "AUTH_FORBIDDEN": "Huna ruhusa ya kufanya kitendo hiki."
  }
}
```

### 12.3 Rust tests

Use `tempfile::tempdir()` + fresh SQLite + migrations. Cover:

- register creates rider + association/stage membership + audit atomically;
- duplicate phone → `RIDER_PHONE_CONFLICT`;
- invalid stage → `MEMBERSHIP_STAGE_INVALID`;
- transfer ends old stage membership and preserves history;
- archive closes active membership;
- actor from association A cannot read/write association B rows;
- missing permission → `AUTH_FORBIDDEN`;
- transaction rollback leaves no orphan rider/membership.

### 12.4 Frontend tests

- Zod rejects empty names/short phone.
- `riderService.register` sends `register_member`.
- Error mapping renders the translated `RIDER_PHONE_CONFLICT` message.
- Table renders empty/loading/error states.
- Both locales have the rider and error keys.

---

## 13. Test matrix

| Layer | Test | Expected |
| --- | --- | --- |
| Rust service | duplicate phone | `RIDER_PHONE_CONFLICT`, nothing inserted |
| Rust workflow | register success | rider + 2 memberships + audit committed |
| Rust workflow | stage from another association | `AUTH_FORBIDDEN` or `MEMBERSHIP_STAGE_INVALID` |
| Rust membership | transfer | old stage ended, new stage active, history kept |
| Rust authorization | wrong scope | no rows / `AUTH_FORBIDDEN` |
| TS | service command names | `register_member`, `list_riders`, `transfer_rider` |
| TS | error rendering | translated domain code |
| i18n | key parity | `en` and `sw` both define the same keys |

---

## 14. Definition of done (Rider slice)

- [ ] Migration applied; partial unique indexes verified.
- [ ] Rider identity, association membership, stage membership modeled separately.
- [ ] `register_member` workflow is atomic and audited.
- [ ] Transfer/end preserve history.
- [ ] Commands authorize with `AuthorizedActor` and never trust client `associationId`.
- [ ] Domain errors compose into `AppError` with stable codes.
- [ ] Typed TS service + hooks; no direct `invoke` in components.
- [ ] Both locales have all keys; KES formatting via `Intl`.
- [ ] `cargo fmt --check`, `cargo check`, `cargo test`, `tsc --noEmit`, `npm test`,
      `npm run build` pass.

---

## 15. Cloning this template

For each new domain:

1. Add `features/<domain>/{model,dto,repository,service,error}.rs`.
2. Add a thin `commands/<domain>.rs` and register it.
3. Add cross-domain transactions to `application/workflows/` only when needed.
4. Add migration tables with `association_id`, UUID ids, RFC 3339 timestamps, integer KES.
5. Add frontend `types`, `schemas`, `services`, `hooks`, `components`, `pages`.
6. Add `en`/`sw` keys and tests before calling the slice done.

---

## 16. Notes and risks

- **Rider identity is global for the installation.** If future multi-association sharing needs
  per-association identity, add a mapping table; do not overload membership.
- **Phone uniqueness** is per active identity. Confirm the real-world rule with officials before
  release.
- **Stage membership** is per association membership; a rider has at most one active stage at a
  time.
- **Do not persist translated labels**; store codes and translate in the UI.
- **Do not expose raw SQL/paths** in errors or logs.
