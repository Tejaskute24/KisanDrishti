# KisanDrishti (Appsolutely)

Voice-first pesticide label check, spray logging, harvest readiness, and official bulletin relay platform for farmers, FPOs, and buyers.

## Problem Statement (PS)

Smallholder farmers often choose pesticides based on unverified advice without checking the official **CIB&RC** label record for their specific crop, pest, dose, or waiting period — and keep no structured record of what was sprayed. This leads to wasted money on unverified products, accidental use of banned or restricted chemicals, missed pre-harvest waiting periods, and no trustworthy spray history to share with FPOs or buyers.

## Solution & Target Users

KisanDrishti lets a farmer speak or type a product name in **Marathi, Hindi, or English**, checks it strictly against **verified official CIB&RC registry rows**, warns immediately about banned or restricted products (with no dose shown), quotes the label dose and waiting period with source/page/date, logs the spray, calculates the **harvest-ready date**, and relays official alerts.

| User | Needs | Surface |
|---|---|---|
| **Farmer** | Simple voice/tap flow, short spoken answers in `mr`/`hi`/`en`, no typing needed | Mobile app (Expo) & Web app (Next.js) |
| **FPO Staff** | Member lots, live spray compliance, harvest-ready dates | Web dashboard (Next.js) |
| **Buyer** | Consented spray declaration shared lot-by-lot by the farmer | Web dashboard (Next.js) |

## Key Features

- **Voice & Text Label Check (`mr`, `hi`, `en`):** Canonical ingredient matching, approved brand aliases, longest-first mixture matching, crop synonyms (`jowar` → `sorghum`, `bhindi` → `okra`), and `number_check` so no unverified number is ever spoken.
- **Safety-First Verdicts:** Fixed rule order (`banned` → `restricted` → `not_approved` → `registered` → `unknown`). Banned and restricted products trigger immediate refusal **before** asking for pest or formulation.
- **Spray Log & Harvest Readiness:** Records confirmed sprays with idempotent `client_key`, supports undo without deleting history, and computes `ready_after = max(sprayed_on + wait_days)`. Any `null` wait period stays `unknown`, never `0`.
- **Official Alerts (Season Watch):** Relays IMD/CWC/CROPSAP/MPKV bulletins with source and date (within 7 days; expired rain alerts hidden).
- **Lots & Consent-Based Sharing:** Generates immutable spray declarations per lot; FPOs and buyers only see lots explicitly shared by the farmer, with live revalidation against the active registry.
- **Offline & Low-Speech Resilience:** Works fully in `SPEECH_MODE=off` with typed input and on-device speech (`expo-speech` / Web Speech API).

## Workflow Diagram

```mermaid
flowchart LR
    F["Farmer (Voice / Text / Photo)"] --> UI["Mobile App (Expo) / Web App (Next.js)"]
    ORG["FPO / Buyer"] --> WEB["Web Dashboard (Next.js)"]

    UI -->|"POST /ask, /ask/audio, /registry/check"| ENG["Engine API (FastAPI)"]
    UI -->|"Auth, /fields, /log, /lots, /alerts"| PLAT["Platform API (Express + TS)"]
    WEB -->|"Auth, /org/lots, /org/summary"| PLAT

    PLAT -->|"POST /internal/revalidate"| ENG
    ENG --> MATCH["Matcher & Aliases (brand_map, synonyms)"]
    MATCH --> RULES["Pure Verdict Engine (verdict.py)"]
    RULES --> TPL["Templates + number_check (mr/hi/en)"]

    ENG --> DB[("PostgreSQL (Supabase, RLS Locked)")]
    PLAT --> DB
    PLAT --> HARV["Harvest Readiness (harvest.ts)"]
    ENG -.->|"Optional (SPEECH_MODE=remote)"| STT["Local / Remote STT Service"]
```

## Architecture

- **`db/migrations/`** — Plain SQL PostgreSQL migrations (`001_registry.sql` – `010_advisory.sql`) with Row Level Security enabled on all public tables (23 tables incl. `schema_migrations` and `advisory`).
- **`contracts/`** — Frozen JSON API response/request contract schemas.
- **`engine/`** — FastAPI (Python) service:
  - `rules/verdict.py`: Pure verdict engine (`banned` → `restricted` → `not_approved` → `registered` → `unknown`), mixture-component ban checks, clean pest-list splitting.
  - `rules/dose.py`: Dose conversion formula (`ai_g_per_ha / (percent / 100) / 2.47105`).
  - `matching/matcher.py`: Canonical ingredient spelling (`chlorpyriphos` → `chlorpyrifos`), crop synonyms (`jowar` → `sorghum`, `bhindi` → `okra`), longest-first mixture matching, and `brand_map` alias / fuzzy lookup.
  - `speech/`: `transcribe()` / `synthesise()` interface (`off` and `remote` modes).
  - `templates/`: Spoken sentence templates (`mr`, `hi`, `en`) + `number_check` + clean numeric dose speech.
  - `vision/`: Image validation (size, magic bytes, blur) and packet OCR stub/hook.
  - `scripts/`: Idempotent CLI tools (`apply_migrations.py`, `load_registry.py`, `load_bans_and_contacts.py`, `load_aliases.py`, `load_bulletins.py`, `load_advisory.py`, `extract_mup_draft.py`, `eval_50.py`).
  - Routes: `/health`, `/registry/coverage`, `/registry/check`, `/registry/options`, `/registry/by-pest`, `/ask`, `/ask/audio`, `/photo/packet`, `/photo/crop`, `/guidance`, `/audio/{key}`, `/internal/revalidate`.
- **`platform/`** — Node.js + Express (TypeScript strict) service:
  - EdDSA JWT auth, device signup/login, invite-only `POST /auth/org/signup` (requires `join_code`), refresh token rotation with reuse revocation, `express-rate-limit` on `/auth/*`, configurable `TRUST_PROXY_HOPS`.
  - Fields, crop seasons, spray logs (concurrent-safe `client_key` idempotency), server-side harvest date calculation, batched engine revalidation.
  - `asyncHandler` error handling, UUID & real-date validation (`YYYY-MM-DD` with `::text` queries to avoid timezone shift).
  - Alerts, notices, help contacts, lots, lot sharing/consent, organisation views, `DELETE /me`.
- **`web/`** — Next.js App Router web app & dashboard (farmer pages: Home, Ask, Quick Check, Fields, Spray Log, Harvest, Alerts, Lots, Help, Settings; FPO/buyer org pages: Overview, Lots, Lot Detail, Members; 36-crop dropdowns with `en`/`mr`/`hi` labels, dynamic `GET /registry/coverage` ordering and `not verified yet` indicators, offline service worker, Web Speech API helper, 3D/lite landing experiences).
- **`mobile/`** — Expo (React Native) farmer app foundation (theme tokens, i18n `mr`/`hi`/`en`, session state machine, `expo-speech`).
- **`speech_local/`** — Optional local `faster-whisper` STT server scaffold (`127.0.0.1` only).

## Database & Data Status (Supabase)

- Migrations `001`–`008` applied on Supabase (`009_schema_migrations.sql` added in repo); RLS enabled on all public tables.
- `registry_source`:
  - `banned` (`as_on=2026-10-31`, `active=true`, `ban_list_complete=true`) — **93** verified `ban_rule` rows.
  - `use` (`as_on=2026-09-30`, `active=true`) — **163** verified `registry_row` rows (`soybean` & `onion`, verified against the 3 CIB&RC MUP PDFs).
- `crop_coverage`: `soybean` and `onion` marked `complete=true`.
- `data/registry/use_all_crops_draft.csv` & `data/registry/review/*_review.csv`: **2,137** draft rows extracted across **31** additional crops from the 3 official CIB&RC MUP PDFs (`30.09.2026`), all with `verified_by` / `verified_at` left **blank** for human review (`radish`, `turnip`, and `vegetables` have 0 matches in the 3 PDFs).
- `data/registry/restricted_crops.csv`: crop-specific restriction mappings for `chlorpyrifos`, `dazomet`, `malathion`, `mancozeb`, `oxyfluorfen`, and `quinalphos`.
- `data/registry/brand_aliases_approved.csv`: approved aliases (incl. reviewed Marathi aliases); `data/registry/brand_aliases_proposed.csv` (186 rows, `checked_by` empty) remains pending review and is not loaded.
- `help_contact`: **17** KVK contact rows.
- `bulletin`: **3** rows loaded (expired; original dates preserved).
- Seeded demo organisations: `Sample FPO Nashik`, `Sample Buyer Agri`.

## Deployment

- **Web App (Vercel):** `https://kisan-drishti-eta.vercel.app` (set `WEB_ORIGIN=https://kisan-drishti-eta.vercel.app` on Render Platform).
- **Platform API (Render):** `https://kisandrishti-1.onrender.com` (set `TRUST_PROXY_HOPS=1` for per-IP rate limiting).
- **Engine API (Render):** `https://kisandrishti-losk.onrender.com` (`uvicorn app.main:app --host 0.0.0.0 --port $PORT`, `SPEECH_MODE=off`, `DEMO_MODE=false`, set `WEB_ORIGIN=https://kisan-drishti-eta.vercel.app`).

## Test, CI & Security Status

- **`engine/`:** `python -m pytest -q` — **72 / 72 passed**.
- **`platform/`:** `npm test` — **15 / 15 passed** (`vitest v4.1.12`), `npm run build` (`tsc`) clean, `npm audit` — **0 vulnerabilities**.
- **`web/`:** `npm run typecheck`, `npm run lint` (`0 errors, 0 warnings`), and `npm run build` clean (Next.js 16.5.3 Turbopack).
- **CI (`.github/workflows/ci.yml`):** Postgres 17 service, double `apply_migrations` idempotency check, ban/contact/alias loaders, `ruff check`, `pytest -v`, non-blocking `eval_50.py` evaluation, `platform` (`npm test`, `npm run build`), and `web` (`typecheck`, `lint`, `build`).

## Quick Start (Fresh Database, No Manual SQL)

1. Copy `.env.example` to `.env` and fill in your values.
2. Apply migrations (safe to re-run):
   ```bash
   cd engine
   python -m app.scripts.apply_migrations
   ```
3. Load bans, crop-specific restrictions, contacts, aliases, and verified use rows (all safe to re-run):
   ```bash
   python -m app.scripts.load_bans_and_contacts
   python -m app.scripts.load_aliases
   python -m app.scripts.load_registry ../data/registry/use_soybean_onion_fixed.csv --as-on 2026-09-30 --url https://ppqs.gov.in/divisions/cib-rc/major-uses-of-pesticides --sha256 <SHA256> --activate --complete-crops soybean,onion
   ```
4. Start the services:
   ```bash
   # Engine
   cd engine
   pip install -r requirements.txt
   python -m pytest -v
   uvicorn app.main:app --reload --port 8000

   # Platform
   cd platform
   npm install
   npm test
   npm run build
   npm start

   # Web
   cd web
   npm install
   npm run dev
   ```
5. Create an FPO or buyer login (after running `platform` build):
   ```bash
   cd platform
   DATABASE_URL=... ORG_USER_EMAIL=... ORG_USER_PASSWORD=... ORG_JOIN_CODE=... node scripts/create-org-user.mjs
   ```

## Safety Rules

- No dose, waiting period, ban, phone number, or bulletin is invented.
- Only rows with `verified_at` set from `active` sources are served.
- `null` wait period means `unknown`, never `0`.
- Verdict logic lives only in `engine/app/rules/verdict.py`.
- Harvest date logic lives only in `platform/src/services/harvest.ts`.
- All dates use `Asia/Kolkata`. `DEMO_TODAY` is honoured only when `DEMO_MODE=true`.
- Default `SPEECH_MODE=off` so the full typed flow works without speech models.

## Optional features

- **Packet photo:** `pip install -r engine/requirements-vision.txt`. Without it the app asks the farmer to type the name.
- **Fertiliser doses:** `python -m app.scripts.load_guidance`. A row in `data/guidance/fertiliser.csv` is shown only after a person checks it against the source page and fills `verified_by`.
- **Rain warnings:** `cd engine; python -m app.scripts.fetch_alerts`, once a day. It reads the public district warning layer behind the IMD website (IMD's API needs a key). No heavy rain, nothing stored.
- **Leaf photo check:** train once with `python -m app.scripts.train_leaf --soybean <dir> --onion <dir>` (see the script for the two CC BY 4.0 image sets). Without the files in `data/models/leaf/` every photo answers "not sure".
- **Unfamiliar spellings:** set `LLM_URL=http://127.0.0.1:11434` with `ollama pull qwen3:1.7b`. It only proposes a listed ingredient for the farmer to confirm.
- **Better Marathi name matching:** `uvicorn names_server:app --port 8200` in `speech_local/` (accept the terms for `bharatgenai/Param2-Embedding-1.4B`), then set `NAMES_URL=http://127.0.0.1:8200`. The first request embeds every listed name and takes several minutes on a CPU.
- **Marathi answer audio:** `speech_local/tts_pregenerate.py` makes Indic Parler-TTS audio for chosen answer sentences in advance. It only speaks Marathi without figures (the model garbles digits and English), so numbers stay on screen. Other answers use the browser voice.
- **AI4Bharat speech to text:** accept the terms for `ai4bharat/indic-conformer-600m-multilingual`, sign in with `hf auth login`, install `speech_local/requirements-indic.txt`, then run `STT_BACKEND=indic uvicorn server:app --port 8100` in `speech_local/`. Set `SPEECH_MODE=remote` and `SPEECH_URL=http://127.0.0.1:8100` for the engine and `NEXT_PUBLIC_VOICE=server` for the website. Marathi product names are matched only once they are in the approved alias list.
