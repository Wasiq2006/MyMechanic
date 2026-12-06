# MyMechanic

**Settle car damage disputes in seconds, not days.**

MyMechanic helps car rental firms, used-car dealers and insurance surveyors prove the condition of a vehicle. Staff photograph a car at pickup and again at return. AI detects damage, estimates the repair cost, and produces a shareable report that the customer can open from a link.

Built at **Air Webathon '26**, Air University, Islamabad.

---

## The problem

| Question | Answer |
|---|---|
| **Who is the customer?** | Rental companies, used-car dealers, and insurance surveyors |
| **What is painful today?** | Damage disputes with no proof of when the damage happened. Paper checklists and WhatsApp photos are scattered, unsearchable, and easy to argue with. |
| **Why would they pay?** | One lost dispute costs more than a month of subscription. Faster inspections also mean faster car turnaround. |
| **How is it better?** | Every inspection is timestamped, stored in one place, analysed by AI, and shared as a single link. No app install for the customer. |

## Features

**Phase 1: functional core**

- [ ] Home page with recent inspections
- [ ] Camera page: capture or upload car photos from a phone
- [ ] AI backend: analyses photos and returns damage type, location, severity, and a repair cost range
- [ ] Report page with a shareable link

**Phase 2: extras**

- [ ] Pickup vs return comparison (flag only new damage)
- [ ] Annotated images with damage boxes
- [ ] PDF report download
- [ ] "Get repair quotes" request to partner mechanics
- [ ] Dashboard stats (inspections, damages found, estimated cost protected)
- [ ] Anonymous device session

There is **no login** and **no admin portal** by design. Customers get a read-only report link.

## How it works

```mermaid
flowchart LR
  A[Camera page] -->|upload photos| B[(Supabase Storage)]
  A -->|image URLs| C[FastAPI AI service]
  C -->|Roboflow model| D[Damage JSON]
  D --> E[(Supabase Postgres)]
  E --> F[Report page /report/token]
  F --> G[Customer opens share link]
```

## Tech stack

| Layer | Tool |
|---|---|
| Web | Next.js (App Router), TypeScript, Tailwind CSS |
| AI service | FastAPI (Python 3.11), pydantic, free Roboflow hosted vision model |
| Database and storage | Supabase (Postgres and Storage) |
| Hosting | Vercel (web), Render (API) |
| CI | GitHub Actions |

## Project structure

```
mymechanic/
├── web/                 # Next.js app (home, camera, report)
├── api/                 # FastAPI AI service
├── supabase/schema.sql  # Tables, storage bucket, policies
├── docs/architecture.md # Data model and API contract
├── .github/             # CI workflows and PR template
├── TODO.md              # Task list with owners
├── AGENT.md             # Instructions for AI coding agents
└── README.md
```

## Getting started

### Prerequisites

- Node.js 20+
- Python 3.11+ for the API. Python 3.11–3.13 is required only for the optional `run_inference.py` script, because its Roboflow `inference-sdk` dependency does not support Python 3.14.
- A Supabase project
- A free Roboflow account + API key and a hosted car-damage model

### 1. Clone and configure

```bash
git clone https://github.com/<org>/mymechanic.git
cd mymechanic
cp .env.example .env
```

Fill in the values (see the table below). Never commit real keys.

### 2. Set up Supabase

1. Create a project at supabase.com.
2. Open the SQL editor and run `supabase/schema.sql`.
3. Confirm the `car-photos` storage bucket exists.
4. Copy the project URL and anon key into your env files.

### 3. Run the API

```bash
cd api
python -m venv .venv
source .venv/bin/activate        # Windows: .venv\Scripts\activate
pip install -r requirements.txt
# Optional, for running API tests and lint checks:
pip install -r requirements-dev.txt
uvicorn app.main:app --reload --port 8000
```

Check it: http://localhost:8000/health

### 4. Run the web app

```bash
cd web
npm install
npm run dev
```

Open http://localhost:3000. Note: the camera needs HTTPS on phones, so test on a deployed URL or use a tunnel.

## Environment variables

| Variable | Where | Description |
|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | web | Supabase project URL |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | web | Supabase public anon key |
| `API_URL` | web | Set automatically by the Vercel `web` → `api` service binding; local `next dev` uses `http://localhost:8000` when no binding is present |
| `ROBOFLOW_API_KEY` | api | Roboflow API key (**server-side only**) |
| `ROBOFLOW_MODEL_ID` | api | Roboflow model path from the model page, e.g. `car_damage_severity-cnfnt/3` |
| `ROBOFLOW_API_URL` | api | Optional hosted inference base URL (default `https://serverless.roboflow.com`) |
| `ROBOFLOW_MIN_CONFIDENCE` | api | Optional minimum confidence (default `0.4`) |
| `ALLOWED_ORIGINS` | api | Comma-separated CORS origins |

To run the configured model against one local image or a publicly reachable image URL:

```bash
cd api
pip install -r requirements-inference.txt
python run_inference.py /path/to/car.jpg
```

The API service uses a lightweight HTTPX request to Roboflow. The optional SDK dependency above is only for this local inference CLI; it is kept out of the deployed API bundle to stay within Vercel's function size limit.

## API

### `POST /analyze`

Request:

```json
{
  "pickup_urls": ["https://..."],
  "return_urls": ["https://..."],
  "vehicle_label": "Toyota Corolla ABC-123"
}
```

Response:

```json
{
  "damages": [
    {
      "type": "dent",
      "location": "front left door",
      "severity": "moderate",
      "cost_min": 8000,
      "cost_max": 15000,
      "bbox": [120, 80, 200, 140],
      "confidence": 0.82
    }
  ],
  "total_cost_min": 8000,
  "total_cost_max": 15000,
  "summary": "One moderate dent on the front left door."
}
```

Costs are in PKR. `type` is one of `dent | scratch | crack | broken_part | other`. `severity` is one of `minor | moderate | severe`.

## Testing and CI

```bash
# web
cd web && npm run lint && npm run build

# api (install development tools with `pip install -r requirements-dev.txt`)
cd api && ruff check . && pytest
```

GitHub Actions runs these checks on every pull request. `main` only accepts PRs with passing checks.

## Deployment

1. **Supabase:** run `supabase/schema.sql` and configure the web app's `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY` variables.
2. **Vercel Services:** import the repository with the repository root as the project root, enable the Services framework, and keep `vercel.json` at the root. Add `ROBOFLOW_API_KEY`, `ROBOFLOW_MODEL_ID`, and `ALLOWED_ORIGINS` for the API service. The `API_URL` binding is generated from the `web` → `api` service binding; do not set it manually.
3. **Preview and production:** deploy a preview first, verify `/api/health` and the inspection-to-report flow, then promote/deploy to production. Vercel Services must be enabled for the account.

## Demo script

1. State the four founder answers (table above).
2. Show the problem: a messy WhatsApp photo thread and a disputed scratch.
3. Open the camera page on a phone and capture pickup photos.
4. Capture return photos of the same car with new damage.
5. Show the AI result: marked damage, severity, and cost range.
6. Open the shareable report link on a second device.
7. Close with pricing: per inspection or monthly per branch.

## Team

| Member | Focus |
|---|---|
| Wasiq | Infrastructure, CI/CD, deployment, docs |
| Amal | Home and report pages |
| Talha | Camera page and upload flow |
| Sumaid | AI service |

## Git workflow

- `main` is protected. Changes arrive through pull requests only.
- Branch names: `feat/<name>`, `fix/<name>`, `chore/<name>`.
- Keep PRs small, run lint and tests before opening, and tick off the item in `TODO.md`.

## Limitations and responsible use

- Repair costs are **estimates**, not quotes.
- AI detection can miss damage or flag false positives. Reports are decision support, not legal proof.
- The initial free Roboflow model (`car_damage_severity-cnfnt/3`, Public Domain) classifies severity (`minor`/`moderate`/`severe`) rather than damage type, so damage type falls back to `other` until we switch to a model with dent/scratch/crack classes.
- Photos may include number plates or people. Customers should be told that photos are taken and stored.
- Database policies in `schema.sql` are demo-grade and must be tightened before production use.

## License

MIT (or choose before publishing).
