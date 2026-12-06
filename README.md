# Boda Registry

Boda Registry is an offline-first Windows desktop application for managing boda boda association records. It is built with Tauri, React, Rust, and SQLCipher and is designed for associations that need dependable local record keeping without depending on a cloud account or an internet connection.

## Status

The project is currently in **Phase 3: first-time setup and authentication**, with the database foundation, setup/login flow, role-based access control, encrypted vault, bilingual UI, and Data & Storage page already implemented.

Core domain screens are being built phase by phase. Setup, authentication, association details, stage listing, settings, vault management, and data-location management are backed by Rust and SQLite. Some remaining domain pages are still prototypes and will be connected to the database in later phases.

## Features

- Offline-first Windows desktop application.
- First-run association setup and administrator creation.
- Login, logout, sessions, and role-based permissions.
- Encrypted local database using SQLCipher.
- Master-password and recovery-key vault with optional Windows DPAPI convenience unlock.
- Plaintext-to-encrypted database migration for existing installations.
- Safe data-folder switching with database and keystore copying.
- English and Kiswahili interface with persistent language selection.
- Association settings and stage management foundations.
- User accounts with role assignment and built-in official roles.
- Role and permission administration, including custom roles built from the fixed permission catalog.
- Temporary passwords for new/reset accounts with a forced password-change screen on first sign-in.
- Data & Storage diagnostics: database path, size, WAL/SHM files, SQLite version, migrations, and record counts.
- Domain workspaces for riders, motorcycles, welfare, fines, officials, reports, connections, and users.

## Tech Stack

| Area | Technology |
| --- | --- |
| Desktop shell | Tauri 2 |
| Frontend | React 19, TypeScript, Vite 7 |
| Routing | React Router 8 |
| Server state | TanStack Query |
| UI | Tailwind CSS 4, shadcn/ui, Radix UI, Lucide |
| Forms and validation | React Hook Form, Zod |
| Client state | Zustand |
| Internationalization | i18next, react-i18next |
| Backend | Rust, SQLx 0.8 |
| Database | SQLite via SQLCipher |
| Password hashing | Argon2id |
| Vault encryption | XChaCha20-Poly1305 |
| Testing | Rust tests, Vitest, Testing Library |

## Project Structure

```text
.
├── src/                       React application
│   ├── app/                   App shell, providers, router, bootstrap hooks
│   ├── components/ui/         Shared UI primitives
│   ├── features/              Self-contained business features
│   │   └── <feature>/
│   │       ├── components/    Feature screens and modals
│   │       ├── services/      Typed Tauri IPC clients
│   │       ├── store/         Feature Zustand state
│   │       └── query/         Feature query helpers (when needed)
│   ├── shared/                Cross-feature frontend infrastructure
│   │   ├── state/             Global app/session state
│   │   ├── services/          Shared IPC and system clients
│   │   ├── query/             Shared query keys/infrastructure
│   │   └── lib/               Shared utils, constants, sample data
│   ├── i18n/                  English and Kiswahili resources
│   └── types/                 Shared frontend types
├── src-tauri/                 Rust backend
│   ├── migrations/            SQLx migrations
│   └── src/
│       ├── application/       Multi-domain workflows
│       ├── commands/          Tauri command boundary
│       ├── features/          Domain and infrastructure features
│       ├── infrastructure/    Data location and database plumbing
│       └── shared/            Shared Rust helpers
└── public/                    Static assets
```

## Getting Started

### Prerequisites

- Windows 10 or Windows 11
- Node.js 22 or newer
- Rust 1.92 or newer
- Tauri 2 Windows prerequisites:
  - Microsoft C++ Build Tools
  - Windows SDK
  - WebView2 runtime
- A working Perl installation for the vendored OpenSSL build used by SQLCipher

The first Rust build compiles SQLCipher and OpenSSL from source and can take a significant amount of time. Later builds reuse the compiled artifacts.

### Install dependencies

```bash
npm install
```

### Run in development

```bash
npm run tauri dev
```

On first launch, the application asks you to create a vault. Choose a master password, store the recovery key in a safe place, then complete association setup.

### Build for production

```bash
npm run tauri build
```

### Frontend-only development

```bash
npm run dev
```

## Verification

```bash
cargo fmt --manifest-path src-tauri/Cargo.toml -- --check
cargo check --manifest-path src-tauri/Cargo.toml --lib
cargo test --manifest-path src-tauri/Cargo.toml --lib
npx tsc --noEmit
npm test
npm run build
```

The current suite contains 49 Rust tests and 5 frontend tests.

## Data and Security

- Records are stored locally in SQLite.
- Production databases are encrypted with SQLCipher.
- The database key is randomly generated and wrapped with:
  - a password-derived Argon2id key,
  - a randomly generated recovery key,
  - optionally, a Windows DPAPI-protected copy for the current Windows account.
- The plaintext database key is never written to disk, logged, or sent to the frontend.
- The default data directory is the Tauri local application-data directory:
  - `%LOCALAPPDATA%\com.bodaregistry.desktop`
- A custom data directory can be selected from **Data & Storage**. The application copies the encrypted database and `vault.json` to the new folder before switching.
- Losing both the master password and the recovery key makes the encrypted database unrecoverable.

## Roadmap

- Phase 1: Project foundation
- Phase 2: Database foundation
- Phase 3: First-time setup and authentication
- Phase 4: Association and stage management
- Phase 5: Rider management
- Phase 6: Stage membership and transfers
- Phase 7: Motorcycle management
- Phase 8: Welfare management
- Phase 9: Discipline and fines
- Phase 10: Officials and permissions
- Phase 11: Reports, backups, and restore
- Phase 12: Testing and Windows distribution

## Development Notes

- React never connects to SQLite directly. All data access goes through typed Tauri commands.
- Authorization is enforced in Rust; frontend checks are for presentation only.
- Association data is scoped by the authenticated session.
- Database migrations live in `src-tauri/migrations/`.
- Product and implementation decisions are documented in `dev_plan/`.
