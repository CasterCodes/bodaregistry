# 03 — React Frontend Plan

> Depends on **Plan 01 — Architecture & Shared Contracts** and **Plan 02 — Rust Backend Plan**.
> The frontend consumes the IPC contract; it does not invent SQL or business rules.

---

## 0. Current frontend state

```
src/
├── _components/layout/{AppLayout,Header,Sidebar}.tsx
├── app/{App,router,providers}.tsx
├── components/ui/*                    # shadcn primitives
├── features/
│   ├── auth/SplashScreen.tsx
│   ├── backup/BackupRestore.tsx
│   ├── connections/Connections.tsx
│   ├── dashboard/Dashboard.tsx
│   ├── fines/Fines.tsx
│   ├── motorcycles/Motorcycles.tsx
│   ├── officials/Officials.tsx
│   ├── reports/Reports.tsx
│   ├── riders/{RidersList,RiderDetails}.tsx
│   ├── settings/Settings.tsx
│   ├── setup/SetupWizard.tsx
│   ├── stages/Stages.tsx
│   ├── storage/Storage.tsx
│   ├── vault/VaultPage.tsx
│   ├── users/Users.tsx
│   └── welfare/Welfare.tsx
├── hooks/{useDatabase,use-mobile}.ts
├── lib/{utils,constants}.ts
├── stores/{appStore,useAppStore}.ts
├── types/index.ts
├── styles/globals.css
└── main.tsx
```

Already true:

- React Router 8 (`react-router`), routes in `app/router.tsx`.
- Setup gate redirects to `/setup` until `setupComplete`.
- TanStack Query is installed; setup/auth/settings call Rust services directly, while remaining
  prototype pages still use in-memory Zustand until their slices land.
- `@tauri-apps/api` 2.12.5 pinned to match Rust 2.12.7.
- **i18n is installed** (`i18next` 27.2.10 + `react-i18next` 18.0.3), with English/Kiswahili
  resources, persisted language, and a shared `LanguageSwitcher`.
- `/storage` shows database facts (paths, sizes, SQLite pragmas, migrations, record counts) and
  safely switches the data folder with a folder picker, `VACUUM INTO` copy, and restart.

---

## 1. Target structure

```
src/
├── app/{App.tsx,router.tsx,providers.tsx,ProtectedRoute.tsx}
├── components/
│   ├── ui/                    # shadcn
│   ├── layout/                # AppLayout, Sidebar, Header, LanguageSwitcher
│   ├── forms/                 # shared field wrappers
│   ├── tables/                # DataTable, pagination
│   └── feedback/              # EmptyState, ErrorState, LoadingState
├── features/<domain>/
│   ├── components/
│   ├── pages/
│   ├── hooks/
│   ├── services/
│   ├── schemas/
│   ├── types/
│   └── index.ts
├── hooks/
├── i18n/
│   ├── index.ts               # i18next init, resources, fallback, store sync
│   ├── language.ts            # Language type + language metadata
│   ├── format.ts              # Intl date/number/KES helpers
│   ├── locales/{en,sw}.ts
│   └── locales.test.ts        # key parity
├── lib/
│   ├── formatters/  validators/  constants/
│   ├── query-keys.ts
│   └── utils/
├── services/
│   ├── ipc.ts                 # typed invoke + AppError normalization
│   ├── backup.ts  filesystem.ts  window.ts
├── stores/                    # Zustand: session/setup/UI/preferences
├── types/
├── styles/
└── main.tsx
```

**Migration rule:** move one feature at a time into `features/<domain>/`; keep existing PascalCase
files until that feature is migrated (no big-bang rename).

---

## 2. Phase F0 — Foundation

### 2.1 Install i18n packages

```bash
npm install i18next react-i18next
```

(Installed: `i18next` 27.2.10 + `react-i18next` 18.0.3. `i18next-browser-languagedetector` is **not**
needed — language is an explicit user choice persisted in the app store.)

### 2.2 `src/services/ipc.ts`

```ts
import { invoke } from "@tauri-apps/api/core";

export interface AppError { code: string; message: string }

export async function ipc<T>(command: string, args?: Record<string, unknown>): Promise<T> {
  try {
    return await invoke<T>(command, args);
  } catch (e) {
    if (e && typeof e === "object" && "code" in e) throw e as AppError;
    throw { code: "INTERNAL", message: String(e) } satisfies AppError;
  }
}

// Stable code -> translation key (never surface raw messages).
export function errorKey(err: unknown): string {
  const code = (err as AppError | undefined)?.code ?? "INTERNAL";
  return `errors.${code}`;
}
```

### 2.3 `src/lib/query-keys.ts`

```ts
export const qk = {
  riders: {
    all: ["riders"] as const,
    list: (p: unknown) => ["riders", "list", p] as const,
    detail: (id: string) => ["riders", "detail", id] as const,
  },
  stages: { all: ["stages"] as const },
  // one entry per domain
};
```

### 2.4 i18n bootstrap (`src/i18n/index.ts`)

```ts
import i18n from "i18next";
import { initReactI18next } from "react-i18next";
import { useAppStore } from "@/stores/appStore";
import { DEFAULT_LANGUAGE } from "./language";
import en from "./locales/en";
import sw from "./locales/sw";

void i18n.use(initReactI18next).init({
  resources: { en: { translation: en }, sw: { translation: sw } },
  lng: useAppStore.getState().language ?? DEFAULT_LANGUAGE,
  fallbackLng: "en",
  supportedLngs: ["en", "sw"],
  interpolation: { escapeValue: false },
});

// Keep i18next in sync with the persisted preference.
useAppStore.subscribe((state) => {
  if (state.language !== i18n.language) void i18n.changeLanguage(state.language);
});

export default i18n;
```

Import `@/i18n` once in `main.tsx` before rendering.

### 2.5 `src/i18n/format.ts`

```ts
import type { Language } from "@/i18n";

const locale = (lang: Language) => (lang === "sw" ? "sw-KE" : "en-KE");

export const formatMoney = (cents: number, lang: Language) =>
  new Intl.NumberFormat(locale(lang), {
    style: "currency", currency: "KES", minimumFractionDigits: 0,
  }).format(cents / 100);

export const formatDate = (iso: string, lang: Language) =>
  new Intl.DateTimeFormat(locale(lang), { dateStyle: "medium" }).format(new Date(iso));
```

### 2.6 Store: language preference

Add to `appStore` (persisted via Zustand `persist` to `boda-app-storage`):

```ts
language: "en" as Language,
setLanguage: (language: Language) => set({ language }),
```

- Default `en`; fallback `en`.
- **Not** part of association settings; survives restart locally.

### 2.7 `src/services/preferences.ts`

Thin helper to read/write the language (and future theme) through the store, so components never
touch `localStorage` directly.

---

## 3. Phase F1 — Setup wizard & shell

**Status:** setup finish calls `complete_setup` and stores the returned session; Splash/Login and
protected-route guards are wired to Rust. Language selection is on the setup welcome screen, the
shared `LanguageSwitcher` is in the header and Settings, and Phase 3 setup/auth/shell strings are
translated. Remaining domain page titles/strings migrate with their feature slices.

1. Add a **Language** step as the first wizard step (or a toggle on the welcome screen):
   `English` / `Kiswahili`, with a one-line explanation that it can be changed in Settings.
2. Wire the existing org/stages/rules steps to Rust commands (Plan 02 B1) instead of in-memory seed.
3. On finish: persist association + stages, set `setupComplete`, navigate to dashboard.
4. `LanguageSwitcher` component in the header (globe icon + menu) and a full selector in Settings.
5. Update `Header`/`Sidebar`/page titles to use `t()`.

---

## 4. Phase F2 — Riders (reference feature)

> The complete, copyable blueprint (types → Zod → service → hooks → components → pages → routes →
> i18n keys → tests) is **Plan 05 — Rider Feature Example**. Build it once here, then reuse the
> shape for every other domain.

Feature folder:

```
src/features/riders/
├── components/{rider-table,rider-form,rider-search,rider-status-badge,rider-details-card}.tsx
├── pages/{riders-page,register-rider-page,rider-details-page}.tsx
├── hooks/{use-riders,use-rider,use-create-rider,use-update-rider}.ts
├── services/rider-service.ts
├── schemas/rider-schema.ts
├── types/rider.ts
└── index.ts
```

---

## 5. Phases F3–F7 — remaining domains

| Phase | Domains | Notes |
| --- | --- | --- |
| F3 | Motorcycles | reuse DataTable + form pattern |
| F4 | Welfare | case detail with contributions/handovers |
| F5 | Discipline & fines | payment dialog with balance guard |
| F6 | Officials & users | role-aware UI; login screen |

> **Sequencing note (phases.md):** setup creates the first admin and the login screen in **Phase 3**;
> this phase adds the full officials/RBAC management UI.
| F7 | Reports, backups, audit, settings | **language selector on reports**, backup/restore |

Each phase follows the Plan 05 template. Do not start a new domain before the previous slice's
end-to-end path works against SQLite.

---

## 6. Feature template (every domain)

```
features/<domain>/
├── types/<domain>.ts          # Entity, CreateInput, UpdateInput, ListParams
├── schemas/<domain>-schema.ts # Zod mirrors Rust validation
├── services/<domain>-service.ts
├── hooks/use-<domain>s.ts     # list query
├── hooks/use-<domain>.ts      # detail query
├── hooks/use-create-<domain>.ts
├── hooks/use-update-<domain>.ts
├── components/<domain>-table.tsx
├── components/<domain>-form.tsx
├── pages/<domain>-page.tsx
└── index.ts
```

Rules:

- Components **never** call `invoke` directly — only feature services/hooks.
- Hooks own query keys + invalidation (`qk.<domain>.all`).
- Forms use `react-hook-form` + `zodResolver`.
- Every user-facing string uses `useTranslation()`.
- Loading/empty/error states are explicit (shared `feedback/` components).
- Errors: `t(errorKey(err))` with a generic fallback (`errorKey` from `services/ipc`).

---

## 7. Localization (i18n) rules

> Full language plan: **Plan 04 — Languages & Localization**.
- **Languages:** `en` (fallback) + `sw` (Kiswahili), first-class.
- **Keys are namespaced:** `common.*`, `navigation.*`, `setup.*`, `settings.*`, `riders.*`,
  `welfare.*`, `discipline.*`, `fines.*`, `reports.*`, `validation.*`, `errors.*`.
- **No hardcoded user-facing text** — including buttons, labels, placeholders, toasts, empty states,
  validation messages, table headers, and dialog titles.
- **No sentence concatenation.** Use interpolation:
  `t("riders.count", { count })` → `"{{count}} riders"` / `"Wanachama {{count}}"`.
- **Pluralization** via i18next `_one`/`_other` (and Swahili forms as needed).
- **Dates/numbers/currency** via `src/i18n/format.ts` (`Intl`, KES), never manual string building.
- **Status/role labels**: store codes in DB; translate with `t(\`status.${code}\`)`.
- **Reports**: pass the current language to `generate_report`/`export_report`.
- **Fallback:** missing `sw` key falls back to `en`; a missing key in both shows the key in dev and a
  safe label in production (add a dev-only warning).
- **Extensibility:** add `src/locales/<code>/translation.json` + a `LANGUAGES` entry; no refactor.

### Translation file shape

```json
{
  "common": { "save": "Save", "cancel": "Cancel", "search": "Search" },
  "navigation": { "dashboard": "Dashboard", "riders": "Riders" },
  "riders": {
    "title": "Riders",
    "add": "Register rider",
    "count_one": "{{count}} rider",
    "count_other": "{{count}} riders",
    "fields": { "firstName": "First name", "phone": "Phone" },
    "empty": "No riders yet"
  },
  "validation": { "required": "This field is required" },
  "errors": {
    "RIDER_PHONE_CONFLICT": "A rider with this phone number already exists.",
    "AUTH_FORBIDDEN": "You do not have permission to perform this action.",
    "INTERNAL": "Something went wrong"
  }
}
```

```json
{
  "common": { "save": "Hifadhi", "cancel": "Ghairi", "search": "Tafuta" },
  "navigation": { "dashboard": "Dashibodi", "riders": "Wanachama" },
  "riders": {
    "title": "Wanachama",
    "add": "Sajili mwanachama",
    "count_one": "Mwanachama {{count}}",
    "count_other": "Wanachama {{count}}",
    "fields": { "firstName": "Jina la kwanza", "phone": "Simu" },
    "empty": "Hakuna wanachama bado"
  },
  "validation": { "required": "Sehemu hii inahitajika" },
  "errors": {
    "RIDER_PHONE_CONFLICT": "Mwanachama mwenye namba hii ya simu tayari yupo.",
    "AUTH_FORBIDDEN": "Huna ruhusa ya kufanya kitendo hiki.",
    "INTERNAL": "Hitilafu imetokea"
  }
}
```

> Swahili strings above are a starting point; have them reviewed by native speakers / association
> officials before release.

---

## 8. Routing

Keep `react-router` `createBrowserRouter`. Add feature routes under the authenticated layout:

```
/                    → Dashboard
/setup               → SetupWizard (language toggle on welcome)
/login               → LoginPage
/riders              → RidersPage
/riders/new          → RegisterRiderPage
/riders/:id          → RiderDetailsPage
/stages              → StagesPage
/motorcycles         → MotorcyclesPage
/welfare             → WelfarePage
/discipline          → DisciplinePage
/fines               → FinesPage
/officials           → OfficialsPage
/users               → UsersPage
/reports             → ReportsPage
/vault               → VaultPage (create/protect/unlock SQLCipher database)
/storage             → StoragePage (database facts + data-folder switch)
/settings            → SettingsPage
```

Guards: redirect to `/setup` while `!setupComplete`; redirect to `/login` when setup is complete but
there is no authenticated session. Permission-aware UI uses the actor's permission list, but Rust
remains authoritative.

---

## 9. State rules

| State | Where |
| --- | --- |
| Server data (riders, fines, …) | **TanStack Query** |
| Session/setup/UI/preferences (incl. **language**) | **Zustand** (`boda-app-storage`) |
| Form state | local `useState` / react-hook-form |
| URL state (filters, page) | search params |

Do **not** copy query data into Zustand. Invalidate with `queryClient.invalidateQueries`.

---

## 10. Testing

- **Vitest + Testing Library + jsdom** (installed).
- Unit-test: Zod schemas, formatters, status/label mapping.
- Component-test: form validation, table empty/loading/error states.
- **i18n tests:**
  - Render a component in `en` and `sw` and assert translated text.
  - Missing `sw` key falls back to `en`.
  - Changing language updates the UI and persists.
  - Money/date formatting uses the selected locale (KES).
- Mock `@tauri-apps/api/core` `invoke` in tests.
- Run `npm test`, `npx tsc --noEmit`, `npm run build` before declaring a slice done.

---

## 11. Acceptance for the frontend

- [ ] `ipc.ts` used everywhere; no direct `invoke` in components.
- [ ] Every domain follows the feature template.
- [x] Language selector in setup and Settings; choice persists across restarts.
- [x] `/storage` shows database facts and supports a safe data-folder switch with restart.
- [x] `/vault` gates startup with create/protect/unlock/lock and displays the recovery key once.
- [ ] All UI strings come from `t()`; `en` and `sw` keys exist. Phase 3 setup/auth/shell done;
  remaining domains migrate with their slices.
- [ ] Dates/money use `Intl` with KES and the selected locale. Formatters exist and Settings uses
  them; remaining pages still need adoption.
- [ ] Reports pass the selected language to Rust.
- [x] Loading/empty/error states handled in Phase 3 screens; error codes translated.
- [x] `tsc --noEmit`, `npm run build`, `npm test` pass.
- [ ] No hardcoded sample data left in production paths.
