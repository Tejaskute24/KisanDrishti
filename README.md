# KisanDrishti (Appsolutely) — Backend

Voice-first pesticide label check, spray logging, harvest readiness, and official bulletin relay backend.

## Architecture

- `db/migrations/` — Plain SQL PostgreSQL migrations (`001_registry.sql` – `007_lockdown.sql`) with Row Level Security enabled on all public tables.
- `contracts/` — Frozen JSON API response/request contract schemas.
- `engine/` — FastAPI (Python) service:
  - `rules/verdict.py`: Pure verdict engine (banned → restricted → not_approved → registered → unknown).
  - `rules/dose.py`: Dose conversion formula (`ai_g_per_ha / (percent / 100) / 2.47105`).
  - `matching/`: Alias / edit-distance product matching.
  - `speech/`: `transcribe()` / `synthesise()` interface (`off` and `remote` modes).
  - `templates/`: Spoken sentence templates (`mr`, `hi`, `en`) + `number_check`.
  - `vision/`: Image validation (size, magic bytes, blur) and packet OCR stub/hook.
  - Routes: `/health`, `/registry/check`, `/ask`, `/photo/packet`, `/photo/crop`, `/guidance`, `/audio/{key}`, `/internal/revalidate`.
- `platform/` — Node.js + Express (TypeScript strict) service:
  - EdDSA JWT auth, device signup/login, refresh token rotation with reuse revocation.
  - Fields, crop seasons, spray logs with server-side harvest date calculation & engine revalidation.
  - Alerts, notices, help contacts, lots, lot sharing/consent, organisation views, `DELETE /me`.

## Quick Start

1. Copy `.env.example` to `.env` and fill in your values.
2. Apply SQL migrations `001`–`007` to PostgreSQL.
3. Engine:
   ```bash
   cd engine
   pip install -r requirements.txt
   pytest
   uvicorn app.main:app --reload --port 8000
   ```
4. Platform:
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
