# Agent Instructions (MyMechanic)

This file guides AI coding agents working in this repository.

## Project summary

MyMechanic is a web app for car-condition inspections (rental/dealer/insurance use).
Flow: capture pickup/return photos -> upload to Supabase Storage -> FastAPI `/analyze` (vision model) -> store damage report in Supabase -> share report link `/report/<token>`.

## Repo layout

- `web/` - Next.js (App Router, TypeScript, Tailwind) frontend.
- `api/` - FastAPI (Python 3.11) AI analysis service, backed by a free Roboflow hosted model.
- `supabase/schema.sql` - database tables, storage bucket, policies.
- `docs/` - architecture and API notes.
- `.github/` - CI workflows and PR template.

## Working rules

- Keep changes small and aligned with `TODO.md`.
- Do not commit secrets. Use `.env.example` as the template; real values go in `.env` / `web/.env.local` / `api/.env`.
- Prefer the existing stack: Next.js App Router + TS + Tailwind in `web/`; FastAPI + pydantic in `api/`.
- Vision comes from a **free Roboflow hosted model** selected via `ROBOFLOW_MODEL_ID`. Keep `ROBOFLOW_API_KEY` server-side only.
- No login/admin portal by design. Customer access is via shareable report token link.
- Treat AI repair costs as estimates (PKR), not quotes.

## Commands

Web:

```bash
cd web
npm install
npm run dev      # http://localhost:3000
npm run lint
npm run build
```

API:

```bash
cd api
python -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000
ruff check .
pytest
```

## Data / API contract

- `POST /analyze` accepts `pickup_urls`, `return_urls`, `vehicle_label`.
- Returns `damages[]` (`type`, `location`, `severity`, `cost_min`, `cost_max`, `bbox`, `confidence`), totals, and `summary`.
- Damage types: `dent | scratch | crack | broken_part | other`.
- Severity: `minor | moderate | severe`.

## Safety / product notes

- Photos may contain PII (plates/people); handle/store responsibly.
- Supabase policies in `schema.sql` are demo-grade; tighten before production.
- Camera capture requires HTTPS on real phones (use deployed URL or tunnel).
