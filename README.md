# KisanDrishti (Appsolutely) — Backend

Voice-first pesticide label check, spray logging, harvest readiness, and official bulletin relay backend.

## Architecture

- `db/migrations/` — Plain SQL PostgreSQL migrations (`001_registry.sql` – `009_schema_migrations.sql`) with Row Level Security enabled on all public tables (22 tables incl. `schema_migrations`).
- `contracts/` — Frozen JSON API response/request contract schemas.
- `engine/` — FastAPI (Python) service:
  - `rules/verdict.py`: Pure verdict engine (banned → restricted → not_approved → registered → unknown).
  - `rules/dose.py`: Dose conversion formula (`ai_g_per_ha / (percent / 100) / 2.47105`).
  - `matching/`: Alias / edit-distance product matching.
  - `speech/`: `transcribe()` / `synthesise()` interface (`off` and `remote` modes).
  - `templates/`: Spoken sentence templates (`mr`, `hi`, `en`) + `number_check`.
  - `vision/`: Image validation (size, magic bytes, blur) and packet OCR stub/hook.
  - `scripts/`: CLI loaders & eval (`apply_migrations.py`, `load_registry.py`, `load_bans_and_contacts.py`, `load_aliases.py`, `load_bulletins.py`, `eval_50.py`).
  - Routes: `/health`, `/registry/check`, `/ask`, `/ask/audio`, `/photo/packet`, `/photo/crop`, `/guidance`, `/audio/{key}`, `/internal/revalidate`.
- `platform/` — Node.js + Express (TypeScript strict) service:
  - EdDSA JWT auth, device signup/login, refresh token rotation with reuse revocation.
  - Fields, crop seasons, spray logs with server-side harvest date calculation & engine revalidation.
  - Alerts, notices, help contacts, lots, lot sharing/consent, organisation views, `DELETE /me`.
- `mobile/` — Expo (React Native) farmer app foundation (theme tokens, i18n `mr`/`hi`/`en`, session state machine, `expo-speech`).
- `web/` — Next.js dashboard foundation (Web Speech API helper).
- `speech_local/` — Optional local `faster-whisper` STT server scaffold (`127.0.0.1` only).

## Database & Verified Data Status (Supabase)

- Migrations `001`–`008` applied; RLS enabled on all 21 public tables.
- `registry_source`:
  - `banned` (`as_on=2026-10-31`, `active=true`, `ban_list_complete=true`) — **93** verified `ban_rule` rows.
  - `use` (`as_on=2026-09-30`, `active=true`) — **163** verified `registry_row` rows (`soybean` & `onion`, verified against the 3 CIB&RC MUP PDFs).
- `crop_coverage`: `soybean` and `onion` marked `complete=true`.
- `help_contact`: **17** KVK contact rows.
- `bulletin`: **3** rows loaded (expired; original dates preserved).
- Seeded demo organisations: `Sample FPO Nashik`, `Sample Buyer Agri`.

## Deployment

- Platform API (Render): `https://kisandrishti-1.onrender.com` (set `TRUST_PROXY_HOPS=1` on Render for per-IP rate limiting)
- Engine API (Render): `uvicorn app.main:app --host 0.0.0.0 --port $PORT` (`SPEECH_MODE=off`, `DEMO_MODE=false`)

## Test & Security Status

- `engine/`: `python -m pytest -v` — **41 / 41 passed**
- `platform/`: `npm test` — **12 / 12 passed** (`vitest v4.1.12`), `npm run build` (`tsc`) clean, `npm audit` — **0 vulnerabilities**
- CI (`.github/workflows/ci.yml`): Postgres 17 service, double `apply_migrations` idempotency check, ban/contact/alias loaders, `ruff check app tests`, `pytest -v`, `npm run build`, and `npm test`.
- Brand aliases: reviewed Marathi aliases added (`data/registry/brand_aliases_approved.csv`, duplicate rows removed); unverified `data/registry/brand_aliases_proposed.csv` remains pending review.
- Evaluation: `engine/app/scripts/eval_50.py` evaluates `engine/tests/questions_50.csv` through `/ask`.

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
4. Engine:
   ```bash
   cd engine
   pip install -r requirements.txt
   python -m pytest -v
   uvicorn app.main:app --reload --port 8000
   ```
5. Platform:
   ```bash
   cd platform
   npm install
   npm test
   npm run build
   npm start
   ```

## Safety Rules

- No dose, waiting period, ban, phone number, or bulletin is invented.
- Only rows with `verified_at` set from `active` sources are served.
- `null` wait period means `unknown`, never `0`.
- Verdict logic lives only in `engine/app/rules/verdict.py`.
- Harvest date logic lives only in `platform/src/services/harvest.ts`.
- All dates use `Asia/Kolkata`. `DEMO_TODAY` is honoured only when `DEMO_MODE=true`.
- Default `SPEECH_MODE=off` so the full typed flow works without speech models.
 
<!-- testing CI/CD pipeline -->
