# Boda Registry — Development Plans

Implementation plans for the **Tauri 2 + React 19 + TypeScript + SQLite** desktop app.
The plans are **connected**: one domain model, one IPC contract, one localization contract, delivered
in the same vertical-slice order.

| Plan | Scope | Read when |
| --- | --- | --- |
| [01 — Architecture & Shared Contracts](./01-ARCHITECTURE-AND-CONTRACTS.md) | Target structure, domain model, IPC contract, business rules, transaction boundaries, i18n contract | **First** — it is the contract for the other plans |
| [02 — Rust / Tauri Backend Plan](./02-RUST-BACKEND-PLAN.md) | State, DB, migrations, errors, feature-first backend, workflows, RBAC, locale-aware reports | Building the backend |
| [03 — React Frontend Plan](./03-REACT-FRONTEND-PLAN.md) | Feature folders, IPC services, Query hooks, forms, tables, routes, i18n setup, per-domain UI work | Building the UI |
| [04 — Languages & Localization Plan](./04-LANGUAGES.md) | English + Kiswahili first-class, setup/settings selection, persistence, formatting, reports, testing, extensibility | Working on any user-facing text |
| [05 — Rider Feature Example](./05-RIDER-FEATURE-EXAMPLE.md) | Complete vertical slice (DB → Rust → TS → UI → i18n → tests) with a phase-by-phase build plan | Building any feature (use as template) |
| [phases.md](./phases.md) | 12-phase build order, milestones, first-week checklist, and plan-alignment decisions | Planning/sequencing work |
| [PACKAGES.md](./PACKAGES.md) | Installed packages, versions, and rationale | Dependency questions |

---

## How the plans connect

```
01 defines:  domain list · IPC names · payloads · errors · rules · transactions · i18n contract
                     │
      ┌──────────────┼───────────────────────────┐
      ▼              ▼                           ▼
02 implements   03 implements               04 implements
(Rust)          (React)                     (i18n)
features/       types/services/hooks        en/sw resources,
commands/       pages/routes                selection, formatting
infrastructure/
      └──────────────── vertical slice ───────────────────────┘
                                  │
                                  ▼
                    05 is the worked example
                    (Rider Management, end to end)
```

A domain is only "done" when **both** sides exist, work end-to-end against SQLite, and its labels
exist in **English and Kiswahili**.

> The **canonical 12-phase build order** is in [phases.md](./phases.md). It sequences the slices below
> and reconciles the draft roadmap (BodaManager) with this repo's actual constraints.

---

## Condensed development roadmap

> **Full build order:** [phases.md](./phases.md). The table below is a condensed mapping; phases.md
> carries the detailed tasks, tables, screens, rules, and alignment decisions.

| Phase | Scope | Backend (02) | Frontend (03) | i18n (04) | Exit criterion |
| --- | --- | --- | --- | --- | --- |
| **P0 Foundation** | App boots against SQLite | `AppState`, DB init (WAL/FK), migrations, `AppError`, command scaffold | restructure, `ipc.ts`, query keys, shared table/feedback | i18next init, `Language` type, store field, formatters, `LanguageSwitcher` shell | `get_settings` round-trips; language persists; checks green |
| **P1 Association / Stages** | Organization setup | association, units, stages | setup wizard (**language first**), stages page | `setup.*`, `navigation.*`, `stages.*` en/sw | Create org + stages persisted; language chosen at setup |
| **P2 Riders / Memberships** | Core registry (reference slice) | riders + memberships, transfer tx | riders list/detail/form, transfer dialog | `riders.*`, `status.*`, `validation.*` en/sw | Plan 05 DoD met; transfer preserves history |
| **P3 Motorcycles** | Fleet registry | motorcycle module | motorcycles page | `motorcycles.*` en/sw | Register/assign motorcycle |
| **P4 Welfare** | Welfare cases | cases, contributions, handovers | welfare pages/forms | `welfare.*` en/sw | Contribution + handover with balance rules |
| **P5 Discipline / Fines** | Rules and money | rules, violations, fines, payments, appeals | discipline + fines pages | `discipline.*`, `fines.*` en/sw | Payment cannot exceed balance; status derived |
| **P6 Officials / Users** | Governance + auth | officials, users, Argon2id login | officials, users, login | `officials.*`, `users.*`, `roles.*` en/sw | Roles + hashed auth; one active term |
| **P7 Reports / Backups** | Output + safety | locale-aware reports, backups, audit, dashboard | reports (**language selector**), backup/restore, dashboard | `reports.*` en/sw + report label map in Rust | Export + backup/restore in both languages |
| **P8 Hardening** | Release quality | Rust tests, indexes, tracing | Vitest tests, error states, cleanup | key-parity + fallback tests, native-speaker review | Tests green; no sample data; no hardcoded strings |

**Rules**

> **Ordering note:** [phases.md](./phases.md) puts the **first administrator + login** in Phase 3
> (setup) and full **officials/RBAC** in Phase 10. The condensed P6 row groups them for brevity;
> follow phases.md for sequencing.

- Finish a phase before starting the next; verify with `cargo check`/`cargo test`, `tsc --noEmit`,
  `npm run build`, `npm test`.
- Every phase adds its translation keys in `en` **and** `sw` as part of "done".
- P2 is the reference implementation; clone its shape for P3–P7 (Plan 05 §15).

---

## Vertical slices (tracker)

| Slice | Domain | Backend (02) | Frontend (03) | i18n (04) | Status |
| --- | --- | --- | --- | --- | --- |
| S0 | Foundation | state, errors, DB init, migrations, command scaffold | restructure, `ipc.ts`, query keys, shared table/feedback | i18next init, language persistence, formatters | ◐ SQLCipher vault + DB/migrations + i18n + `/storage` data-location UI done; remaining domain pages in progress |
| S1 | Association / Units / Stages | association, units, stages | setup wizard (language step), stages | setup/navigation/stages keys | ◐ setup + association read + stage list done; full CRUD in Phase 4 |
| S2 | Riders / Memberships | riders + transfer tx; **see Plan 05** | riders list/detail/form, transfer dialog | riders/status/validation keys | ☐ |
| S3 | Motorcycles | motorcycle module | motorcycles page | motorcycles keys | ☐ |
| S4 | Welfare | cases, contributions, handovers | welfare pages/forms | welfare keys | ☐ |
| S5 | Discipline / Fines | rules, violations, fines, payments, appeals | discipline + fines pages | discipline/fines keys | ☐ |
| S6 | Officials / Users | officials, users, Argon2id login | officials, users, login | officials/users/roles keys | ◐ Argon2id login/session done; officials/users UI pending |
| S7 | Reports / Backups | locale-aware reports, backups, audit, dashboard, settings | reports (language selector), backup/restore, dashboard, settings | reports keys + Rust report labels | ☐ |
| S8 | Hardening | Rust tests, indexes, tracing | Vitest tests, error states, cleanup | parity/fallback tests, review | ☐ |

> Update the Status column as slices complete.

---

## Non-negotiable rules (all plans)

1. React **never** talks to SQLite; it calls Rust commands.
2. Business rules and multi-step operations live in Rust **feature services or application
   workflows**, inside **one transaction**.
3. Money is stored as **integer whole KES**; IDs are **UUID v4**; timestamps are **RFC 3339**.
4. The database lives in the OS **local** app-data dir (`%LOCALAPPDATA%\com.bodaregistry.desktop\`), never in the repo. A pointer file permits an optional user-chosen data folder.
5. Every mutation writes an `audit_log` row.
6. Zustand holds **only** session/setup/UI/preferences state; TanStack Query holds Rust data.
7. No SQL outside a feature's `repository.rs`; no business logic in `commands/` or React components.
8. `AuthorizedActor` is the only authorization context; never trust a client-supplied association id.
9. **English + Kiswahili are first-class**; DB stores codes, never translated labels; no hardcoded UI strings.
10. Language is an **application preference** (local), not an association setting; reports accept a `locale`.
11. Business domains live in `features/`; database/filesystem/logging/backup implementation details
    live in `infrastructure/`. Infrastructure never imports features or commands.

---

## Environment reminders

- Package manager: **npm** (`package-lock.json`), not pnpm.
- App name: **Boda Registry**; identifier `com.bodaregistry.desktop`.
- Versions: Tauri 2.12.7 · React 19.3.1 · react-router 8.5.3 · Vite 7.3.2 · SQLx 0.8.6.
- i18n: `i18next` 27.2.10 + `react-i18next` 18.0.3 installed; English/Kiswahili setup/auth/shell
  migrated, remaining domain strings follow their slices (see Plan 04 §3.1).
- Full Tauri builds may need `CARGO_BUILD_JOBS=2` on this machine (`0xc0000142` otherwise).
- Checks before finishing a slice: `cargo check` / `cargo test`, `npx tsc --noEmit`,
  `npm run build`, `npm test`, `npm run lint`.
