# Boda Registry — Installed Packages & Rationale

> Last updated: 2026-12-03
> App: **Boda Registry** (Tauri 2 desktop, Windows)
> Repo: `D:\hobby\bodaregistry`

This document records **what is installed, the exact version, and why**. It is intended as the
source of truth for dependency decisions so upgrades are deliberate.

---

## 0. Environment & tooling

| Tool | Version | Notes |
| --- | --- | --- |
| OS | Windows (win32) | Target platform |
| Node.js | 22.23.2 | Satisfies Vite 8 / React Router 8 baseline (Node ≥ 22.22) |
| npm | 10.9.8 | **This project uses npm**, not pnpm (`package-lock.json` is committed) |
| rustc | 1.92.0 | Caps several crates (see §6) |
| cargo | 1.92.0 | |
| tauri-cli | 2.10.1 (`@tauri-apps/cli`) | |
| WebView2 | 158.0.4370.45 | Windows webview runtime |

**Lockfiles:** `package-lock.json` and `src-tauri/Cargo.lock` must be committed. Update dependencies deliberately, never with blind `@latest`.

---

## 1. Architecture decision (why these packages)

The core rule for Boda Registry:

> **React never talks to SQLite directly.** React calls **Rust commands** (`invoke`), and Rust owns the database, transactions, and business rules.

This matters because the app has multi-step rules that must be atomic:

- A rider cannot have two active stage assignments.
- A stage/association transfer must preserve history.
- A welfare contribution must belong to the correct association and case.
- A fine payment must not exceed the outstanding balance without explicit handling.

Therefore:

- **SQLx** is used in Rust (not `tauri-plugin-sql` from the frontend) for transactional work.
- **TanStack Query** manages the async results of Rust commands in React.
- **Zustand** holds only small UI/session state (setup, current org, current stage, sidebar).
- **Zod + React Hook Form** validate inputs in the UI; **Rust re-validates** (frontend validation is not a security boundary).

`tauri-plugin-sql` has been removed; the vault owns all database access.

---

## 2. Frontend runtime dependencies

| Package | Installed | Purpose | Why |
| --- | --- | --- | --- |
| `react` | 19.3.1 | UI library | Required. Bumped to ≥19.2.7 for React Router 8. |
| `react-dom` | 19.3.1 | DOM renderer | Required. |
| `react-router` | 8.5.3 | Routing | v8 package; replaced `react-router-dom` (see §6). |
| `@tanstack/react-query` | 5.99.2 | Async data/caching | Wraps Rust `invoke` calls; caching, retries, refetch after mutations. |
| `@tanstack/react-table` | 9.3.1 | Table logic | Sorting/filtering/pagination for rider, fine, and payment registers. |
| `@tanstack/react-virtual` | 3.14.28 | List virtualization | Keeps large rider/contribution lists responsive. |
| `react-hook-form` | 7.73.1 | Form state | Low-rerender forms for registration, transfers, contributions. |
| `@hookform/resolvers` | 5.2.2 | RHF + Zod bridge | Connects schemas to forms. |
| `zod` | 4.3.6 | Schema validation | Defines input shapes for forms (Rust still enforces rules). |
| `zustand` | 5.0.12 | Global UI state | Setup/session/current stage/sidebar only — **not** a DB cache. |
| `i18next` | 27.2.10 | i18n core | English + Kiswahili resources, fallback, interpolation, plurals. See Plan 04. |
| `react-i18next` | 18.0.3 | React bindings | `useTranslation` / provider for all UI text. See Plan 04. |
| `@tauri-apps/api` | 2.12.5 | JS↔Rust bridge | `invoke`, events. Pinned to match Rust `tauri` 2.12.7. |
| `@tauri-apps/plugin-dialog` | 2.7.0 | File/confirm dialogs | Backup/restore and destructive confirmations. |
| `@tauri-apps/plugin-fs` | 2.5.0 | Approved filesystem access | Backup files, exports. |
| `@tauri-apps/plugin-log` | 2.9.2 | Frontend logging | Mirrors logs to the Rust log plugin. |
| `@tauri-apps/plugin-opener` | 2.5.3 | Open files/links | Open exported PDFs/CSVs. |
| `@tauri-apps/plugin-shell` | 2.3.5 | Process/shell (template) | Present from starter; keep capabilities minimal. |
| `@tauri-apps/plugin-store` | 2.5.1 | Small persistent settings | Preferences that don't belong in SQLite. |
| `@tauri-apps/plugin-window-state` | 2.5.0 | Remember window size/position | Desktop polish. |
| `tailwindcss` | 4.2.4 | Styling | Utility CSS; theme tokens (2px radius, blue primary). |
| `@tailwindcss/vite` | 4.2.4 | Tailwind Vite integration | Tailwind v4 is configured via the Vite plugin. |
| `tw-animate-css` | 1.4.0 | Animation utilities | shadcn animations. |
| `shadcn` | 4.4.0 | Component CLI | Installs/updates owned UI primitives. |
| `radix-ui` | 1.4.3 | Accessible primitives | Unified Radix package used by shadcn components. |
| `class-variance-authority` | 0.7.1 | Variant styling | Component variants (button sizes/variants). |
| `clsx` | 2.1.1 | Conditional classes | Combined in `cn()`. |
| `tailwind-merge` | 3.5.0 | Resolve class conflicts | Combined in `cn()`. |
| `lucide-react` | 1.8.0 | Icons | Consistent icon set. |
| `sonner` | 2.0.7 | Toasts | Success/error notifications (shadcn-recommended). |
| `next-themes` | 0.4.6 | Theme handling | Present for light/dark support. |
| `react-day-picker` | 9.14.0 | Date picker | Date inputs (fines/payments/reports). |
| `date-fns` | 4.1.0 | Date formatting | Human-readable dates. |
| `recharts` | 3.11.2 | Charts | Installed, **currently unused** (Dashboard uses CSS bars). |
| `jspdf` | 4.2.1 | PDF export | Report/statement export. |
| `jspdf-autotable` | 5.0.7 | PDF tables | Tabular report export. |
| `xlsx` | 0.18.5 | Spreadsheet export | Excel-compatible reports. |
| `uuid` | 14.0.0 | Client IDs | Stable IDs for records created in the UI. |
| `@fontsource-variable/geist` | 5.2.8 | Font | Self-hosted Geist variable font (offline). |

---

## 3. Frontend dev dependencies

| Package | Installed | Purpose | Why |
| --- | --- | --- | --- |
| `typescript` | 5.8.3 | Type checking | `npm run build` runs `tsc` first. |
| `vite` | 7.3.2 | Dev server / bundler | Kept on 7.x (see §6 for Vite 8 deferral). |
| `@vitejs/plugin-react` | 4.7.0 | React integration | Pairs with Vite 7. |
| `@tauri-apps/cli` | 2.10.1 | Tauri CLI | `npm run tauri`. |
| `vitest` | 5.1.2 | Unit/integration tests | Frontend test runner. |
| `jsdom` | 31.0.1 | DOM test environment | Required by Testing Library. |
| `@testing-library/react` | 16.3.3 | Component testing | Render/assert React components. |
| `@testing-library/user-event` | 14.6.13 | User interaction | Realistic clicks/typing. |
| `@testing-library/jest-dom` | 8.0.0 | DOM matchers | `toBeInTheDocument`, etc. (loaded in setup). |
| `@biomejs/biome` | 2.6.9 | Lint + format | Single fast toolchain (replaces ESLint/Prettier). |
| `@types/react` | 19.3.3 | React types | Type safety. |
| `@types/react-dom` | 19.3.0 | React DOM types | Type safety. |
| `@types/uuid` | 10.0.0 | UUID types | Type safety. |
| `autoprefixer` | 10.5.0 | CSS prefixing (legacy) | From starter; Tailwind v4 does not require it. |
| `postcss` | 8.5.10 | CSS pipeline (legacy) | From starter; kept for compatibility. |

### Added tooling config

| File | Purpose |
| --- | --- |
| `vitest.config.ts` | jsdom environment, globals, `src/test/setup.ts`, `@` alias. |
| `src/test/setup.ts` | Imports `@testing-library/jest-dom/vitest`. |
| `biome.json` | Formatter (2-space indent) + recommended lint preset. |

### npm scripts added

| Script | Command |
| --- | --- |
| `test` | `vitest run` |
| `test:watch` | `vitest` |
| `lint` | `biome check src` |
| `format` | `biome format --write src` |

---

## 4. Rust dependencies (`src-tauri/Cargo.toml`)

| Crate | Version | Features | Purpose | Why |
| --- | --- | --- | --- | --- |
| `tauri` | 2.12.7 | — | Desktop runtime | App shell, IPC commands, plugins. |
| `serde` | 1.0.228 | `derive` | Serialization | Command payloads and models. |
| `serde_json` | 1.0.149 | — | JSON | IPC/config/serialization. |
| `sqlx` | 0.8.6 | `runtime-tokio,sqlite,macros,migrate,uuid,time` | SQLite access | Async, transactions, compile-checked queries, migrations. |
| `uuid` | 1.29.3 | `v4,serde` | IDs | Stable record identifiers. |
| `time` | 0.3.55 | `serde,formatting,parsing` | Timestamps | Single date/time library (avoid `chrono` duplication). |
| `thiserror` | 2.0.21 | — | Error types | Structured domain/command errors. |
| `tracing` | 0.1.44 | — | Structured logging | Instrument services. |
| `tracing-subscriber` | 0.3.23 | — | Log output | Subscriber setup for tracing. |
| `argon2` | 0.6.0 | — | Password hashing | Argon2id for local accounts and the vault KEK; never store plaintext. |
| `chacha20poly1305` | 0.10.1 | — | DEK wrapping | XChaCha20-Poly1305 for password/recovery-wrapped database keys. |
| `base64` | 0.22.1 | — | Key envelope encoding | Base64 fields in `vault.json` and DPAPI blobs. |
| `rand` | 0.8.6 | — | Random keys/nonces | OS RNG for DEK, recovery key, salts, nonces. |
| `zeroize` | 1.8.2 | — | Secret cleanup | Clear keys and password buffers after use. |
| `libsqlite3-sys` | 0.30.1 | `bundled-sqlcipher-vendored-openssl` | SQLCipher engine | Encrypted SQLite build; OpenSSL is vendored for Windows. |
| `windows-sys` | 0.59.0 | `Win32_Foundation,Win32_Security_Cryptography` (Windows only) | DPAPI | Optional Windows-account key convenience. |
| `csv` | 1.4.0 | — | CSV import/export | Bulk data and reports. |
| `tempfile` | 3.27.0 (dev) | — | Temp files | Tests with throwaway SQLite DBs/backups. |
| `tauri-plugin-opener` | 2.5.3 | — | Open files/links | (Pre-existing) |
| `tauri-plugin-dialog` | 2.7.0 | — | Native dialogs | (Pre-existing) |
| `tauri-plugin-fs` | 2.5.0 | — | Filesystem | (Pre-existing) |
| `tauri-plugin-shell` | 2.3.5 | — | Shell/process | (Pre-existing, keep scoped) |

> Note: `Cargo.lock` also contains `thiserror 1.0.69` as a **transitive** dependency; the direct
> dependency used by the app is **2.0.21**.

---

## 5. Tauri plugins

All added through `npx tauri add <plugin>` so Rust crate, npm package, `lib.rs` init, and capabilities stay in sync.

| Plugin | Rust | JS | Capability | Why |
| --- | --- | --- | --- | --- |
| Logging | `tauri-plugin-log` 2.9.2 | `@tauri-apps/plugin-log` 2.9.2 | `log:default` | Application logs for support/diagnostics. |
| Store | `tauri-plugin-store` 2.5.1 | `@tauri-apps/plugin-store` 2.5.1 | `store:default` | Small persistent preferences. |
| Single instance | `tauri-plugin-single-instance` 2.5.5 | — | — | Prevent duplicate app instances (must be **first** plugin). |
| Window state | `tauri-plugin-window-state` 2.5.0 | `@tauri-apps/plugin-window-state` 2.5.0 | `window-state:default` (desktop) | Remember window size/position. |
| Dialog | `tauri-plugin-dialog` 2.7.0 | `@tauri-apps/plugin-dialog` 2.7.0 | `dialog:default` | Folder picker for `/storage`. |
| Opener | `tauri-plugin-opener` 2.5.3 | `@tauri-apps/plugin-opener` 2.5.3 | `opener:default` | Reveal the database file in the OS file manager. |

### Capabilities (least privilege)

- `src-tauri/capabilities/default.json`: `core:default`, `log:default`, `dialog:default`, `opener:default`.
- `src-tauri/capabilities/desktop.json`: `window-state:default` for macOS/Windows/Linux only.

> Security note: do not broaden `fs`/`shell` permissions beyond what a feature needs. The frontend must not get unrestricted filesystem or shell access.

---

## 6. Version alignment & deliberate constraints

### 6.1 Tauri JS pinned to Rust versions

The Tauri CLI errors if the npm package and Rust crate major/minor differ. All `@tauri-apps/*` packages are pinned to **exact** versions matching the Rust crates:

| Package | Pinned |
| --- | --- |
| `@tauri-apps/api` | 2.12.5 (matches `tauri` 2.12.7) |
| `@tauri-apps/plugin-dialog` | 2.7.0 |
| `@tauri-apps/plugin-fs` | 2.5.0 |
| `@tauri-apps/plugin-log` | 2.9.2 |
| `@tauri-apps/plugin-opener` | 2.5.3 |
| `@tauri-apps/plugin-shell` | 2.3.5 |
| `@tauri-apps/plugin-store` | 2.5.1 |
| `@tauri-apps/plugin-window-state` | 2.5.0 |

Use `--save-exact` when changing these, or the mismatch error returns.

### 6.2 SQLx is 0.8.6, not 0.9.1

SQLx **0.9.1 requires rustc 1.94.0**; this machine has **1.92.0**, so cargo resolved **0.8.6**.
To adopt 0.9.x later, upgrade the Rust toolchain to ≥1.94 and then bump SQLx deliberately.

### 6.3 Vite stays on 7.x

Vite **8.4.0** exists, but it requires `@vitejs/plugin-react@6`, whose optional Rolldown/Babel
peers (`@rolldown/plugin-babel`, `@babel/plugin-transform-runtime`, `@babel/core`) trigger an
`ERESOLVE` under npm 10. Kept the known-good **Vite 7.3.2 + plugin-react 4.7.0**.

Follow-up options: switch to pnpm (handles peers differently) or add npm `overrides`, then verify `npm run build`.

### 6.4 React Router 8 migration

- `react-router-dom` **removed**.
- All imports moved to the `react-router` root package (v8 exports `createBrowserRouter`, `RouterProvider`, `NavLink`, `Outlet`, `useNavigate`, etc.).
- React bumped to **19.3.1** (Router 8 peer requires ≥19.2.7).

---

## 7. Verification performed

| Check | Result |
| --- | --- |
| `cargo check` (src-tauri) | ✅ exit 0 with all crates/plugins |
| `npx tsc --noEmit` | ✅ 0 errors |
| `npx vitest run --passWithNoTests` | ✅ config valid (no tests yet) |
| `npx biome check biome.json` | ✅ config migrated to current schema |
| `npm run build` (`tsc && vite build`) | ✅ built successfully |
| `npm run tauri dev` | ✅ app runs, window **"Boda Registry"**, no version-mismatch/runtime errors |

Build note: one full build hit a transient `0xc0000142 (STATUS_DLL_INIT_FAILED)` while compiling the
large `windows` crate. Re-running with `CARGO_BUILD_JOBS=2` completed successfully. Use that env var
if it recurs on low-memory/AV-heavy machines.

---

## 8. Installed but not yet used / intentionally deferred

| Item | Status | Reason / next step |
| --- | --- | --- |
| `sqlx` + migrations + Rust commands | Installed, **not wired** | Next major step: migrations, connection pool (WAL + `foreign_keys=ON`), transactional services, `invoke` commands. |
| `@tanstack/react-table` / `react-virtual` | Installed, not used | Adopt in riders/fines/payments tables. |
| `recharts` | Installed, unused | Dashboard currently uses CSS bars; remove or reintroduce deliberately. |
| `argon2` | Installed and used | Argon2id password hashing/verification in Phase 3 auth/setup. |
| `csv`, `jspdf`, `xlsx` | Partially used | Expand for real report export/import. |
| `tauri-plugin-updater` | **Not installed** | Add when distributing builds and signing updates. |
| `tauri-plugin-process` | **Not installed** | Restart uses `AppHandle::restart()` from the backend; no plugin needed. |
| `validator`, `chrono`, `rust_xlsxwriter` | **Not installed** | Alternatives not chosen (use `zod`/`time`/`csv`+`jspdf` instead). |
| Vitest test suites | 5 passing | IPC error normalization + English/Kiswahili key parity; add component/form tests per slice. |
| `i18next` / `react-i18next` | Installed | Phase 3 i18n bootstrap, language persistence, setup/auth/shell translations. |

---

## 9. Recommended next steps

1. **Database layer (highest priority)**
   - `src-tauri/migrations/*.sql` for organizations, stages, riders, stage assignments, welfare cases/contributions, fines/payments, users.
   - SQLite init: `PRAGMA journal_mode=WAL; PRAGMA foreign_keys=ON;`
   - Rust services + `#[tauri::command]` endpoints; use `sqlx::Transaction` for transfers/contributions/payments.
   - Return `thiserror`-based errors; log via `tracing`.
2. **React data layer**
   - Replace Zustand sample data with `invoke` + TanStack Query hooks; invalidate queries after mutations.
3. **Tests**
   - Rust: `tempfile` SQLite DBs, assert invariants (single active stage, transfer history, payment bounds).
   - Frontend: Vitest + Testing Library for forms and guards.
4. **Tables** — adopt TanStack Table/Virtual for large registers.
5. **Optional upgrades** — Vite 8 migration; SQLx 0.9 after Rust ≥1.94.
6. **Auth** — Argon2id hashing for local accounts; never persist plaintext passwords. **Phase 3 done.**
7. **Localization** — i18n is installed and setup/auth/shell are translated; migrate remaining feature strings per slice (Plan 04).

---

## 10. How to add dependencies (policy)

- **Frontend:** `npm install <pkg>` / `npm install -D <pkg>`; for Tauri packages use `--save-exact` and match the Rust crate.
- **Rust:** `cargo add <crate> [--features ...]`; then `cargo check`.
- **Tauri plugins:** `npx tauri add <plugin>` (updates Rust, JS, `lib.rs`, capabilities).
- **Always:** commit `package-lock.json` and `src-tauri/Cargo.lock`; avoid `@latest`/alpha/beta in production; update deliberately and re-run §7 checks.
