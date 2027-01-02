# Kiff — kiff. — the free-forever SA health tracker

**Kilojoules first. No ads, no premium tier, no kak.**

Kiff is a South African health tracker for food, weight, blood pressure and water. It runs fully in your browser (IndexedDB + PWA, works offline), needs no account, and never puts core tracking behind a paywall. An optional email account adds encrypted-in-transit backup and cross-device sync when a Postgres database is configured.

> **Live app:** _Live at https://kiff-xi.vercel.app — the Vercel deployment was created with the provided token. Cloud sync is off (no DATABASE_URL/AUTH_SECRET env vars), so the app runs in fully functional guest mode with the honest panel in Settings._
- **Research that shaped it:** [`docs/RESEARCH.md`](docs/RESEARCH.md) — captured **before** any product code.
- **Repo:** `https://github.com/buttercode101/kiff`

<p>
  <img src="docs/screenshots/today-dark.png" width="200" alt="Kiff Today dashboard in dark mode" />
  <img src="docs/screenshots/food-diary.png" width="200" alt="Kiff SA food diary with kilojoules and macros" />
  <img src="docs/screenshots/water-tank.png" width="200" alt="Kiff water tank with hold-to-lock and Water Hoops unlock" />
  <img src="docs/screenshots/bp-clinic.png" width="200" alt="Kiff blood pressure diary and clinic pack" />
</p>
<p>
  <img src="docs/screenshots/trends.png" width="200" alt="Kiff trends across energy, water, weight and blood pressure" />
  <img src="docs/screenshots/settings-dark.png" width="200" alt="Kiff settings in dark mode" />
  <img src="docs/screenshots/water-hoops.png" width="200" alt="Water Hoops arcade game" />
  <img src="docs/screenshots/desktop-today.png" width="390" alt="Kiff desktop layout" />
</p>

---

## What Kiff does

### Free forever, all of it

| Area | What you get |
|---|---|
| **Food & macros** | ~146 South African foods (pap, phutu, wors, bunny chow, kota, gatsby, biltong, chakalaka, koeksisters, rooibos, mielies, Woolworths / Checkers / Pick n Pay staples), **kilojoules by default** with a one-tap kcal toggle, meal diary, quick add, custom foods, favourites, barcode lookup (camera where supported + manual digits, local codes + Open Food Facts proxy) and a plate builder as a no-black-box "photo assist". |
| **Kiff Quick Log** | Type or say a sentence the way you'd tell a friend — "2 boerie rolls and a Coke", "pap and wors", "1 cup rooibos with milk" — and a local parser splits quantities, SA portions, aliases and fuzzy matches into diary entries (with a preview you can edit or remove before logging). Typed text never leaves the phone. Optional voice input uses the browser's Web Speech API: Kiff asks for consent first, requests on-device recognition where supported, and makes clear that some browsers send voice audio to their own speech service (Kiff never receives or stores the audio). |
| **SA Plate Balance** | A live score of the day's plates against **Kiff's own practical plate guide** (not an official prescription or medical advice): about 5 veg & fruit, 6 starch, 3 protein, 2 dairy servings a day, extras kept in check — extras are counted, never banned. Mixed dishes count toward each group they belong to (pap & wors feeds both starch and protein), and shows a donut, per-group progress and one gentle next-step nudge. |
| **Kiff Coach** | Private, rules-based, non-shaming insights computed on-device from your last 7 days: logging rhythm, protein, water, 7-day home-BP average and weight trend. No AI bill, no cloud, no "you failed". |
| **Weight** | Quick weigh-in (asks for the real scale number — never fills in a guess from your last weigh-in or trend), edit/delete, trend chart with an EWMA-smoothed line across 30/90/365/all ranges, goal weight line, kg/week pace and CSV export. |
| **Blood pressure** | Systolic/diastolic/pulse diary, auto-advance inputs, live home-BP category preview, urgent-high and low prompts, medication flag, 14/30/90-day stats and chart, and a **clinic pack**: one-page PDF built on-device (with server fallback) plus clinic-friendly CSV. |
| **Water** | Tap-a-cup logging (200/250/500/750 ml + custom), 7-day bars, streak, undo, and a giant tank you can **hold for ~1 second to lock for tiny hands** (and hold again to unlock). |
| **Today** | One glass dashboard for the energy ring, macros, Quick Log, water, weight, BP, today's plates, Plate Balance, Kiff Coach and the arcade. |
| **Trends** | 7/14/30-day view of energy + average macros, water vs goal, weight trend and BP averages/high readings; plus **Adaptive maintenance** (learns your real maintenance energy from logged days + weight response, free and on-device, with an honest "what it needs" state), **This week in Kiff** digest and a **shareable 1080×1350 PNG progress card** (Web Share with download fallback, no watermark). |
| **Exports & backups** | Clinic PDF, CSV for food/weight/BP/water (UTF-8 BOM, formula-injection safe), full JSON backup with merge or replace import. |
| **Optional account** | Email + password (scrypt) account for cloud backup and cross-device sync. Guest mode is the default and is never crippled. |

### Units and numbers

- Canonical energy is **kilojoules** (SA labels). `1 kcal = 4.184 kJ`.
- Macro energy uses SA label factors: protein 17 kJ/g, carbs 17 kJ/g, fat 37 kJ/g.
- kJ is displayed to the nearest 10 and grouped with non-breaking spaces (`8 400 kJ`); kcal to the nearest whole number.
- BP categories use a **home-monitoring lens** (target below 135/85; elevated 120–134/80–84; high ≥135/85; very high ≥180/120; low <90/60). The clinic high line of 140/90 is footnoted. Nothing is a diagnosis.

### Personality (on purpose)

- **Liquid glass, SA flavour.** A fixed drifting aurora backdrop in the SA palette (tomato, mielie yellow, ocean teal, bunny purple, koeksister pink) with a fine grain sits behind warm frosted panels: 18–30 px backdrop blur, translucent gradient fills, white specular rims, soft layered shadows and no heavy ink outlines. Chrome (floating header pill, desktop sidebar, bottom dock, bottom sheets, toasts) is the thickest frosted glass; cards and inputs are lighter so text stays crisp on mid-range Android. Forced dark mode gets a smoked-glass palette with a cool rim. There is an opaque fallback via `@supports not (backdrop-filter)` and a full `prefers-reduced-transparency` path. All UI glyphs are self-hosted Lucide icons (no emoji-font tofu on Android or Linux), and the arrangement stays intentionally playful rather than sterile-corporate.
- Motion with intent: spring page transitions, staggered card entrances, SVG chart paths that draw themselves in, animated energy/water bars, count-up numbers, pointer-tilt hero ring, sheen sweep on primary buttons and pop/splash micro-feedback. Everything is transform/opacity-driven and the whole motion layer shuts off under `prefers-reduced-motion: reduce`.
- Copy that talks like a person: no shame, no "good/bad" foods, no streak guilt, no sterile wellness voice.
- Micro-interactions: soft pops and splashes (mutable), confetti when you hit a goal, and hidden games for when you need to go a bit crazy — **Ring Toss** (hold the energy ring on Today), **Water Hoops** (unlocked on your first water goal) and **Little Fishy** (hatched after a 7-day water-goal streak). A shareable weekly progress card can be saved or shared as a clean PNG.
- **No ads, no premium tier, no coins, no "watch a video to continue", no selling data.** The business model is that there isn't one.

---

## Research summary

Full analysis with REA evidence IDs, Play Store stats, review themes and screenshots: **[`docs/RESEARCH.md`](docs/RESEARCH.md)**.

We studied MyFitnessPal, Cronometer, Lose It!, FatSecret, Samsung Health, Flo, MacroFactor, WaterMinder, BP Log, Yazio and the Really Good Apps suite (Really Good Macros / Water / Scale), plus Harris Heller's video on building his own tracker after tiring of MyFitnessPal.

Key findings and what they became in Kiff:

| What the research showed | What Kiff does about it |
|---|---|
| MyFitnessPal's scale is unmatched, but recent ZA reviews are dominated by paywalls, ads and lag; barcode scanning, custom macros and ad-free logging sit behind Premium. | Every core feature, **including barcode lookup and CSV/PDF export**, is free. No ads. Logging is local-first and instant. |
| Cronometer is loved for accuracy but dense; Lose It!/FatSecret show the value of fast, low-friction logging. | One-tap quick add, favourites, cup buttons, hold-to-log shortcuts on Today; rich detail stays one tap away. |
| MacroFactor's coaching is clever, but its mandatory subscription is repeatedly cited in reviews; Flo's Polish shows how much habit-forming UX matters. | Mifflin–St Jeor target suggestions are a free 30-second onboarding wizard, clearly framed as a compass not a prescription. |
| Samsung Health has huge installs but a weak 3.71 rating on Play; BP Log is useful but niche and paid. | BP tracking is a first-class tab with a home-BP lens, urgent-reading guidance and a **clinic-ready PDF** that works offline. |
| WaterMinder proves hydration logging sticks when it is visual and fiddly-fun, but ads/subscriptions intrude. | The water tank, hold-to-lock and unlockable Water Hoops keep it playful without ads or purchases. |
| Really Good Macros/Water/Scale show appetite for opinionated, anti-subscription indie trackers. | Kiff leans into a distinct voice, local-first privacy, and no account requirement. |
| South African shelves and street food are poorly served by US-centric databases, and SA labels lead with kJ. | 146-item SA food table, kJ default with kcal toggle, SA brands and street food, custom foods that work offline forever. |
| People abandon trackers when logging feels like homework or judgement. | Non-shame copy, "showed up anyway" bars, no food as "bad", partial days don't break streaks. |

Detailed flows, retention/friction notes and the 13 product commitments are in `docs/RESEARCH.md`.

---

## Architecture

```
Browser (mobile-first PWA)                       Optional cloud (env-gated)
┌─────────────────────────────────────┐          ┌──────────────────────────────┐
│ React 19 + Next.js 16 App Router    │          │ /api/auth/*  (jose JWT cookie │
│ Tailwind v4 + self-hosted fonts     │          │   + scrypt password hashes)  │
│ zustand store                       │          │ /api/sync    (merge + save)  │
│   ├─ IndexedDB via idb (source of   │  HTTPS   │ /api/barcode (Open Food Facts│
│   │  truth on the device)           │◄────────►│   proxy, rate-limited)       │
│   ├─ immediate IndexedDB writes      │          │ /api/export  (server PDF     │
│   ├─ fav/quick/meal/BP/water actions│          │   fallback)                  │
│   └─ soft deletes + updatedAt       │          │ Postgres (postgres.js)       │
│ Service worker (offline shell +     │          │   kiff_users, kiff_snapshots │
│ runtime cache, network-first pages) │          └──────────────────────────────┘
│ jsPDF clinic pack (client-side)     │
└─────────────────────────────────────┘
```

### Local-first data model

- The whole state is one `KiffSnapshot`: `settings` (name, energy unit, theme, sound, targets, favourites, unlock flags, `waterLocked`), `foods` (custom foods), `logs`, `weights`, `bps`, `waters`.
- Every record carries `id`, `createdAt`, `updatedAt` and optionally `deleted: true` (soft delete).
- State lives in IndexedDB (`kiff-health` → `kv` → `snapshot`) through `idb`. Writes happen **immediately** on every action, so closing the tab straight after logging does not lose data.
- The UI waits for hydration before rendering (`AppShell`), avoiding SSR/date hydration mismatches; charts and dashboards are computed from the store.

### Sync: record-level last-write-wins, tested both sides

When signed in, changes are pushed after a short debounce. Both the client and `POST /api/sync` run the same pure `mergeSnapshots(remote, local)`:

- Arrays are unioned by `id`; the record with the newer `updatedAt` wins; local wins an exact tie.
- Soft deletes travel like any other record, so a delete on one device removes the record on the other.
- Settings merge by `updatedAt` with nested `targets`/`unlock` filled from the older record when necessary.
- The server stores the merged snapshot and returns the superset; the client merges once more with anything logged while the request was in flight.
- The server-side read-merge-write runs inside one Postgres transaction (`INSERT … ON CONFLICT DO NOTHING` for a first sync, then `SELECT … FOR UPDATE`), so two devices syncing at the same moment cannot overwrite each other's records.
- Incoming payloads are deeply validated record by record with `zod` (`src/lib/validation.ts`): real ISO dates, id/length limits, enums, numeric ranges, diastolic below systolic; unknown keys are stripped and malformed records reject the whole backup with a clear message.
- Registering or signing in **never replaces** guest logs: existing device data is merged into the account and back. Signing out keeps data on the device.

The server handles Postgres JSONB being returned as an object or a JSON string (a real bug found by testing against PGlite's wire protocol).

### Auth & security

- Email/password accounts only. No tracking pixels, no social SDKs.
- Passwords: `scrypt` with a random 16-byte salt, compared with `timingSafeEqual`.
- Sessions: HS256 JWT (`jose`) in an `httpOnly`, `SameSite=Lax`, `Secure` (production) cookie, 30-day expiry.
- Registration/login are rate-limited per IP (in-memory, per warm instance).
- Sync is scoped to the signed-in user's own snapshot row. Deleting an account removes `kiff_users` + `kiff_snapshots` (cascade) and wipes the local device copy.
- `zod` validates request bodies; `assertSnapshot` deeply validates/normalises import + sync payloads record by record (real dates, ranges, enums, lengths) with size limits.

### Offline & PWA

- `public/sw.js`: precaches the offline page, manifest and icons; cache-first for `/_next/static`, fonts and icons; network-first with cache fallback for navigations and RSC payloads; never caches `/api/*` or non-GET requests.
- When offline, `AppShell` converts `<Link>` taps into full navigations so the service worker can answer with cached HTML. A visible "Offline" chip and banner confirm that logging still works; sync catches up on reconnect.
- Local persistence failures are never silent: a failed IndexedDB read shows an error without overwriting the saved copy (in-memory edits are merged back on retry), and write failures (quota/blocked storage) keep a persistent warning with a **Retry** button until saving works again.
- `public/manifest.webmanifest` with icons, theme colour, five app shortcuts (Food, Quick log, Blood pressure, Water, Trends) and standalone display; `src/app/icon.png` favicon; `public/offline.html` fallback.

### Exports

- **BP PDF**: built client-side with jsPDF + jspdf-autotable (works offline and keeps data on-device), with a `POST /api/export` server fallback. Includes patient/clinic/range, summary stats, colour-coded table and plain-language notes; WinAnsi-safe text mapping strips emoji.
- **CSV**: UTF-8 BOM for Excel, CRLF, quoting and formula-injection neutralisation (keeps genuine negative numbers).
- **JSON backup/restore**: export everything; import with **merge** (LWW) or **replace**, with a preview of record counts and validation errors.

---

## Run locally

Requirements: Node.js 20+ (tested on Node 26), npm.

```bash
git clone https://github.com/buttercode101/kiff.git
cd kiff
npm install
npm run dev
# open http://localhost:3000
```

No environment variables are needed for the full guest experience. Production build:

```bash
npm run build
npm run start
```

### Scripts

| Command | What it does |
|---|---|
| `npm run dev` | Next dev server |
| `npm run build` / `npm run start` | Production build / server |
| `npm run lint` | ESLint (flat config, Next + React Compiler rules) |
| `npm run typecheck` | `tsc --noEmit` |
| `npm test` | Vitest unit tests (86 tests, 8 files) |
| `npm run test:e2e` | Playwright-core E2E against a production build (see below) |
| `npm run test:responsive` | Layout audit: every page at 320→1440 px, flags overflow and tiny touch targets |
| `npm run db:migrate` | Create the two Postgres tables (optional; the app also creates them lazily) |
| `npm run check` | typecheck + unit tests + build |

### End-to-end tests

`scripts/e2e.mjs` drives the system Chrome (`/usr/bin/google-chrome`, override with `CHROME_PATH`) against a production build. It boots `next start` on port 3100 itself or targets `E2E_BASE`:

```bash
npm run build
node scripts/e2e.mjs                 # guest mode: 29 checks
# with cloud sync (any Postgres, e.g. local or Neon):
DATABASE_URL="postgres://..." AUTH_SECRET="at-least-16-chars-long" node scripts/e2e.mjs   # 32 checks
```

What it actually exercises (mobile viewport 390×844, touch, `en-ZA`, Africa/Johannesburg):

- Onboarding with kJ default, guest entry.
- Today quick water, **Kiff Quick Log** parsing "2 eggs and brown bread" into diary entries, **SA Plate Balance** score + all five groups, **Kiff Coach** cards, quick weigh-in modal validation (no pre-filled guess) and voice consent gating + privacy note.
- Food search/add (wors), quick add + delete, weigh-in, BP validation + save, category preview including mixed 160/55 flagged "Mixed" with per-number out-of-range labels.
- Clinic PDF and CSV downloads validated by file contents/size; weight and food/water CSV exports.
- Water cups, **hold-to-lock** (900 ms) blocking cups, hold-to-unlock, goal celebration, Water Hoops unlock and gameplay.
- Trends sections and range switching; **Adaptive maintenance** (estimate or honest "what it needs" state), **weekly digest** tiles and a real **shareable PNG card** download (>8 KB); settings name/targets validation, kJ↔kcal round-trip, dark mode, JSON backup export, idempotent merge import.
- Reload persistence from IndexedDB; PWA service worker + manifest + **5 app shortcuts**; offline navigation, offline logging and offline reload; desktop layout.
- With cloud enabled: register with existing guest data, sync, sign out, **sign in on a fresh browser context and receive the logs + BP**, duplicate email rejection, sign in again, delete account (cloud + local wiped, old credentials rejected).
- Fails if unexpected console/page errors occur (expected auth 4xx are filtered).

### Responsive audit

`scripts/responsive-audit.mjs` loads all 8 routes at 7 widths (320, 360, 390, 430, 768, 1024, 1440 px) and fails if any page scrolls horizontally, throws console errors, or renders touch targets under 28 px tall:

```bash
E2E_BASE=http://127.0.0.1:3100 npm run test:responsive   # 56 route×size checks, 0 issues
```

**Last verified results (2 Jan 2027, correctness & data-integrity pass):** typecheck, lint and production build pass; unit tests **117/117 passed** without a database (13 files; **120/120** including the 3 Postgres sync-integration tests when `DATABASE_URL` is set), adding regression coverage for BP mixed readings and per-number out-of-range labels, Quick Log aliases/compounds/uncertainty, 146-food macro-vs-kJ consistency, Plate Balance mixed dishes, adaptive maintenance partial days, local IndexedDB failure/retry handling, voice consent/privacy copy, deep `zod` snapshot validation and atomic sync merging; E2E **29/29 guest** and **32/32 cloud** passed (cloud against PGlite over TCP using the same `postgres` client and schema); responsive audit **56/56 passed** across all 8 routes × 7 widths (320–1440 px, 0 overflow, 0 console errors); guest-mode E2E and the responsive audit re-run against the live Vercel deployment after release.

---

## Environment variables

Everything is optional. Copy `.env.example` to `.env.local` if you want cloud sync.

| Variable | Required for | Notes |
|---|---|---|
| `DATABASE_URL` | Cloud accounts + sync | Postgres connection string, e.g. `postgres://user:pass@host:5432/kiff?sslmode=require`. Localhost/127.0.0.1 connects without TLS; remote hosts use TLS. |
| `AUTH_SECRET` | Cloud accounts + sync | Random secret used to sign session JWTs. Must be **at least 16 characters** (`openssl rand -base64 32`). |
| `NEXT_PUBLIC_APP_URL` | Nothing | Optional canonical URL used for `metadataBase` (link previews). |

Cloud sync is switched on only when **both** `DATABASE_URL` and `AUTH_SECRET` (≥16 chars) are set. Otherwise:

- `/api/auth/me` returns `{ user: null, cloud: false }`.
- Register/login/sync return a friendly `503` explaining that guest mode is fully functional and sync needs those two env vars.
- Settings → Account displays the honest "cloud sync isn't switched on" panel with a "Check again" button.

### Turning on cloud sync

1. Create a Postgres database (Vercel Postgres/Neon, Supabase, Railway, or local Postgres).
2. Set `DATABASE_URL` and `AUTH_SECRET` in `.env.local` (or in Vercel → Project → Settings → Environment Variables).
3. Optionally run `npm run db:migrate` (the app also runs `CREATE TABLE IF NOT EXISTS` on first use).
4. Restart the dev server / redeploy, then create an account in Settings. Existing guest logs are merged into the new account.

Schema (created automatically):

```sql
CREATE TABLE IF NOT EXISTS kiff_users (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  email text UNIQUE NOT NULL,
  name text NOT NULL DEFAULT '',
  password_hash text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS kiff_snapshots (
  user_id uuid PRIMARY KEY REFERENCES kiff_users(id) ON DELETE CASCADE,
  data jsonb NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);
```

---

## Deployment

### Vercel

```bash
npm i -g vercel
vercel login
vercel link
# optional cloud sync:
vercel env add DATABASE_URL production
vercel env add AUTH_SECRET production
vercel --prod
```

Or import `buttercode101/kiff` at [vercel.com/new](https://vercel.com/new). Next.js 16 and the App Router are auto-detected; no build settings need changing. If the two env vars are omitted, the deployment runs in fully functional guest mode with the cloud-off panel in Settings — nothing is broken or hidden.

> **Deployment status (1 Jan 2027):** the production deployment is live at <https://kiff-xi.vercel.app>. Cloud sync is off for that deployment (no `DATABASE_URL`/`AUTH_SECRET` env vars set), so it runs in fully functional guest mode with the honest cloud-off panel in Settings. To enable sync on Vercel, add the two env vars as described below (commands above).

### Other hosts

Any Node host that runs `npm run build && npm run start` works (Railway, Render, Fly.io, a VPS). Set the two optional env vars for accounts, and point `DATABASE_URL` at a reachable Postgres.

---

## Privacy & POPIA

Kiff is local-first by default and POPIA-minded by design. The in-app [`/privacy`](src/app/privacy/page.tsx) page explains the full position in plain language; the short version:

- **Guest mode sends nothing anywhere.** Logs live in IndexedDB on your device. Clearing site data deletes them — export a JSON backup if you want a copy.
- **No analytics, no ad SDKs, no pixels, no third-party fonts/CDNs, no data sales.** Fonts and icons are self-hosted.
- **Cloud is opt-in.** If you create an account, the server stores your email, display name, scrypt hash and one snapshot of your logs — for sync and restore only. Deleting the account deletes the server rows and wipes the device.
- **Barcodes only:** the barcode digits you choose to look up go through Kiff's server to Open Food Facts; logs and identity are never attached.
- **POPIA rights built in:** access via JSON/CSV export, correction via in-app editing, deletion via per-item delete / reset local / delete account, objection by simply not opting into cloud.
- **Hosting/borders:** Vercel hosting and a managed Postgres provider (if enabled) may process account data outside South Africa; the privacy note calls this out. Guest health data never crosses a border.
- **Not a medical device.** Values are estimates, BP categories are prompts, and targets are suggestions. The privacy note is plain-language, not legal advice or a compliance certificate.

---

## Project structure

```
src/
  app/
    page.tsx              Today dashboard
    food/page.tsx         Food diary (date nav, meals, edit/delete)
    weight/page.tsx       Weigh-ins, stats, EWMA chart, CSV
    bp/page.tsx           BP diary, category preview, stats, chart, clinic pack
    water/page.tsx        Water tank, hold-to-lock, cups, arcade unlocks
    trends/page.tsx       7/14/30-day trends
    settings/page.tsx     Profile, targets, units, theme, account/sync, backup/import, CSV, reset
    privacy/page.tsx      POPIA-minded privacy note
    api/                  auth, sync, barcode proxy, export fallback, health
    layout.tsx, globals.css, icon.png, not-found.tsx, error.tsx, loading.tsx
  components/             AppShell, FoodPicker (+EditLogModal), features (Quick Log, Plate
                          Balance, Coach, ShareProgressButton), icons, charts, WaterTank, Games,
                          Onboarding, Providers, ui, Toast, Confetti
  data/foods.ts           146-item South African food table + plate builder groups
  lib/                    store, types, db(idb), snapshot, merge, units, bp, trend,
                          nutrition, food-search, quick-log, plate, insights, share-card,
                          csv, pdf, auth, server-db, date, sounds
  public/                 manifest.webmanifest, sw.js, offline.html, icons, self-hosted woff2 fonts
docs/
  RESEARCH.md             Pre-code research analysis with REA evidence IDs
  screenshots/            Real screenshots captured by the E2E run
scripts/
  e2e.mjs                 Playwright-core end-to-end suite
  migrate.mjs             Optional Postgres schema creation
tests/                    Vitest unit tests (features, units, bp, trend, nutrition, food-search, merge, csv/pdf)
```

## Tech stack

Next.js 16.5 (App Router, Turbopack) · React 19.3 · TypeScript 5.9 · Tailwind CSS v4 · zustand 5 · idb 8 · jose 6 · zod 4 · postgres 4 · jsPDF 4 + jspdf-autotable 5 · lucide-react · Vitest 5 · playwright-core. Fonts: Bricolage Grotesque and DM Sans (self-hosted woff2).

## Honest limits

- **Food values are typical estimates**, not lab results; brands and cooking vary. Custom foods let you copy the label once and keep it offline forever.
- **Barcode lookup** depends on the device camera and `BarcodeDetector` support; manual entry always works. Open Food Facts coverage for smaller SA brands is patchy — add the product from its label when it's missing.
- **BP categories** are an educational home-monitoring prompt, not a diagnosis. Very high readings show an urgent-care prompt.
- **Cloud sync** relies on one snapshot per user and LWW merging; it is designed for a person's handful of devices, not real-time collaboration on thousands of records. Size limits are enforced (4.5 MB per snapshot).
- **Rate limiting** is per warm serverless instance (best-effort), suitable for a small free app; put a shared store in front if you scale.
- **Vercel deployment** is live at <https://kiff-xi.vercel.app> (guest mode, cloud sync off). Cloud sync itself requires the Vercel deployment with `DATABASE_URL` + `AUTH_SECRET` (verified locally against a Postgres-wire-compatible server, see Tests).

## Credits & licence

Built in South Africa with a lot of pap and zero upsells. Research influences are credited in `docs/RESEARCH.md`; inspiration from Really Good Apps and Harris Heller is acknowledged there. Code released under the [MIT License](LICENSE).
