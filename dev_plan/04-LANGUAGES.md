# 04 — Languages & Localization Plan

> Cross-cutting plan. Implements the localization contract from **Plan 01 §4** across
> **Plan 02 (Rust)** and **Plan 03 (React)**. English is the default/fallback; **Kiswahili is the
> first alternative and a first-class language**, not a translation afterthought.

---

## 1. Decision

| Item | Decision |
| --- | --- |
| Default language | **English (`en`)** |
| First alternative | **Kiswahili (`sw`)** — offered during setup and in Settings |
| Library | **i18next + react-i18next** |
| Fallback | `fallbackLng: "en"` |
| Where language is chosen | Setup Wizard (first step) and Settings (change anytime) |
| Where language is stored | **Local application preference** (Zustand persist → `localStorage`), not the association DB |
| Formatting | `Intl` with `en-KE` / `sw-KE`; currency **KES** |
| Extensibility | Add `src/locales/<code>/translation.json` + `LANGUAGES` entry (Dholuo, Kikuyu, Kalenjin, Luhya, …) |

**Why local, not DB:** different people may use the same installation and prefer different
languages, and language is a UI preference — it must not travel with association data on backup/sync.
A future per-user `locale` column can be added without breaking this design.

---

## 2. User experience

### 2.1 Setup Wizard

- **Step 1 — Language:** two clear options, English and Kiswahili, with a short note:
  "You can change this later in Settings."
- Selecting a language immediately re-renders the wizard (live preview).
- The choice is saved when the wizard completes (and immediately on change, so a restart keeps it).
- All later setup steps (organization, stages, rules, admin) use the chosen language.

### 2.2 Settings

- A **Language** section with a radio group / select: English, Kiswahili.
- Changing it updates the whole app instantly (no reload).
- Show a note that report language follows this setting (with a per-report override in Reports).

### 2.3 Header (optional convenience)

- A small `LanguageSwitcher` (globe icon) in the header for quick toggling, mirroring Settings.

---

## 3. Frontend implementation

### 3.1 Packages

```bash
npm install i18next react-i18next
```

No language detector package: the user chooses explicitly, and the preference is persisted.

### 3.2 Files

```
src/
├── i18n/
│   ├── index.ts        # init, resources, fallback, store sync
│   ├── language.ts     # Language type + supported-language metadata
│   ├── format.ts       # Intl date/number/KES helpers
│   ├── locales/
│   │   ├── en.ts
│   │   └── sw.ts
│   └── locales.test.ts # en/sw key-parity test
└── _components/
    └── LanguageSwitcher.tsx
```

### 3.3 Init (`src/i18n/index.ts`)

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

useAppStore.subscribe((state) => {
  if (state.language !== i18n.language) void i18n.changeLanguage(state.language);
});

export default i18n;
```

`main.tsx` imports `@/i18n` **before** rendering `<App />`.

### 3.4 Store

```ts
// appStore
language: "en" as Language,
setLanguage: (language: Language) => set({ language }),
```

Persisted in `boda-app-storage`. Default `en`. No server round-trip.

### 3.5 Formatting (`src/i18n/format.ts`)

```ts
import type { Language } from "@/i18n";
const locale = (l: Language) => (l === "sw" ? "sw-KE" : "en-KE");

export const formatMoney = (cents: number, l: Language) =>
  new Intl.NumberFormat(locale(l), {
    style: "currency", currency: "KES", minimumFractionDigits: 0,
  }).format(cents / 100);

export const formatDate = (iso: string, l: Language) =>
  new Intl.DateTimeFormat(locale(l), { dateStyle: "medium" }).format(new Date(iso));

export const formatNumber = (n: number, l: Language) =>
  new Intl.NumberFormat(locale(l)).format(n);
```

Never build currency strings by concatenation; always use `Intl`.

---

## 4. Translation key conventions

```
common.*        Save, Cancel, Search, Actions, Yes/No, Loading, Retry
navigation.*    Sidebar and page titles
setup.*         Wizard steps
settings.*      Settings sections (incl. language)
storage.*       Data & Storage page, DB facts, folder switch
vault.*         Vault create/unlock/recovery and blocked-state UI
status.*        active, inactive, suspended, pending, paid, partial, appealed, waived
roles.*         chairperson, secretary, treasurer, ...
riders.*        Rider feature
stages.*        Stages feature
motorcycles.*   Motorcycles feature
welfare.*       Welfare feature
discipline.*    Discipline/rules feature
fines.*         Fines feature
officials.*     Officials feature
users.*         Users/auth feature
reports.*       Report titles, columns, buttons
validation.*    Form validation messages
errors.*        AppError code → message (AUTH_*, SETUP_*, STORAGE_*, VAULT_*, RIDER_*, MEMBERSHIP_*, DATABASE, IO, INTERNAL)
```

Rules:

- Keys describe **meaning**, not English wording (`riders.add`, not `riders.registerRiderButton`).
- Use interpolation, not concatenation: `t("riders.count", { count })`.
- Use i18next plurals (`_one`/`_other`); add Swahili plural forms where they differ.
- No user-facing string literals in `.tsx`. ESLint/Biome can flag suspicious JSX text.
- Keep `en` and `sw` files structurally identical (same keys) — add a parity test.

---

## 5. Stable identifiers, translated labels

**Database stores codes, UI translates them.** Examples:

| Stored (DB) | English label | Kiswahili label |
| --- | --- | --- |
| `status = "active"` | Active | Hai |
| `status = "suspended"` | Suspended | Amesimamishwa |
| `fine.status = "paid"` | Paid | Imelipwa |
| `level = "subcounty"` | Sub-county | Tarafa |
| `role = "treasurer"` | Treasurer | Mweka Hazina |

- Never store "Hai" or "Active" as a DB value.
- Reports and CSV exports translate labels at generation time; data values stay as stored.
- Sorting/filtering uses codes, not labels.

---

## 6. Reports and exports

- Commands accept `locale`: `generate_report(locale, ...)`, `export_report(locale, ...)`.
- Rust keeps a small label map per locale (`src-tauri/src/i18n/report_labels.rs`) for CSV/printable
  headers; unknown locale falls back to `en`.
- The Reports page defaults to the current app language but allows a **per-report language override**
  (useful when an official wants a Swahili copy while the UI is English).
- Money is formatted as KES using the report locale.
- Business data (names, phone numbers, registration numbers, codes) is **never** translated.

---

## 7. Error messages

- Rust returns `{ code, message }`; `message` is an English fallback.
- UI displays `t(\`errors.${code}\`)` with a generic fallback if the key is missing.
- Validation errors from Zod use `validation.*` keys.
- Do not surface raw Rust/SQL errors to users.

---

## 8. Testing

| Test | Expectation |
| --- | --- |
| Render key pages in `en` | English labels present |
| Render key pages in `sw` | Swahili labels present |
| Missing `sw` key | Falls back to English |
| Change language in Settings | UI updates immediately, no reload |
| Restart app | Selected language persists |
| `formatMoney(150000, "sw")` | KES with `sw-KE` grouping |
| `formatDate(iso, "en")` vs `"sw"` | Locale-appropriate date |
| Report in `sw` | Swahili headers, unchanged data |
| Key parity | `en` and `sw` have identical key sets |
| Error code mapping | `RIDER_PHONE_CONFLICT` shows the translated message |

Add a small script/test that flattens both JSON files and compares key sets.

---

## 9. Adding another Kenyan language

1. Copy `src/locales/en/translation.json` → `src/locales/<code>/translation.json`.
2. Translate values; keep keys identical.
3. Add `{ code, label }` to `LANGUAGES`.
4. Import the resource in `src/i18n/index.ts`.
5. Add the locale to `Intl` helpers if the tag differs (e.g. `luo-KE`, `ki-KE`).
6. Add report labels in `report_labels.rs` if reports are supported.
7. Run parity + rendering tests.

No database migration or command change is required.

---

## 10. Rollout order

1. **F0 (done):** installed `i18next` 27.2.10 + `react-i18next` 18.0.3, init, `Language` type,
   store field, formatters, `LanguageSwitcher` shell.
2. **F1 (done for Phase 3):** language selection on Setup welcome + Settings section; setup/auth/shell
   strings migrated. Remaining domain strings migrate with their feature slices.
3. **Per feature:** replace hardcoded strings with keys as each domain is migrated (Plans 03/05).
4. **F7:** report locale + per-report override.
5. **Pre-release:** native-speaker terminology review with association officials.

> Migrating strings feature-by-feature avoids a risky big-bang translation of the whole app.

---

## 11. Acceptance

- [x] English and Kiswahili selectable in setup and Settings.
- [x] Choice persists locally across restarts; English is the fallback.
- [x] No hardcoded user-facing strings in migrated Phase 3 setup/auth/shell screens.
- [x] `en`/`sw` key parity test passes (`src/i18n/locales.test.ts`).
- [ ] Dates/numbers/currency use `Intl` with KES. Formatters exist; remaining domain screens still
  need to adopt them.
- [x] DB stores codes, not translated labels (auth/RBAC; user-entered names remain user data).
- [ ] Reports are language-aware with an optional override.
- [ ] Error codes map to translated messages.
- [ ] Adding a new language requires only a locale file + selector entry.
