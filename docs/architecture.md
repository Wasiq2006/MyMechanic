# Architecture

## Overview

MyMechanic captures vehicle photos at pickup/return, analyzes damage with a vision model, stores results in Supabase, and exposes a shareable report link.

```text
[Phone/Browser Camera Page]
        |
        | upload images
        v
[Supabase Storage: car-photos]
        |
        | public/signed URLs
        v
[Next.js Web] ---- POST /analyze ----> [FastAPI + Roboflow]
        |                                      |
        | insert inspection + photos + damages  | hosted vision model
        v                                      v
[Supabase Postgres] <------------------ damage JSON
        |
        v
[Report Page /report/<token>] -> customer share link
```

## Components

- **web/** (Next.js, App Router): home, camera, report UI. Talks to Supabase for data/storage and to API for analysis.
- **api/** (FastAPI): accepts image URLs, calls a free Roboflow hosted model, normalizes predictions to the damage schema, and applies the PKR cost table.
- **Supabase**: Postgres for inspections/damages, Storage bucket for photos.

## Vision model (Roboflow)

We use a **free Roboflow hosted model** so the team can demo without training or GPU infrastructure. The model is selected by env var, so we can swap models without code changes.

Environment variables (API side, server-only):

| Variable | Required | Default | Purpose |
|---|---|---|---|
| `ROBOFLOW_API_KEY` | yes | - | Roboflow API key (never expose to the browser) |
| `ROBOFLOW_MODEL_ID` | yes | - | Model identifier, e.g. `car_damage_severity-cnfnt/3` |
| `ROBOFLOW_API_URL` | no | `https://serverless.roboflow.com` | Hosted inference base URL |
| `ROBOFLOW_MIN_CONFIDENCE` | no | `0.4` | Drop low-confidence predictions |

The deployed API sends a lightweight HTTPX POST to the Roboflow Serverless endpoint and sends the API key as `Authorization: Bearer <key>`. The key is never placed in the request URL. The optional `inference-sdk` dependency is used only by the local `api/run_inference.py` CLI and is kept out of the Vercel API bundle to stay within its function size limit.

Mapping rules:

- Roboflow classes are normalized to `dent | scratch | crack | broken_part | other` by keyword (e.g. "Dents" → `dent`, "glass crack" → `crack`).
- Some models classify **severity** directly (`minor | moderate | severe`). When the class name is a severity label, that label is used as-is and the damage type falls back to `other`.
- Otherwise severity is inferred from the bbox area relative to the image: `<2%` minor, `2–8%` moderate, `>8%` severe. Missing image dimensions default to `moderate`.
- `location` is derived from the bbox center and is **image-relative** (`upper left`, `center`, etc.), not a car part. A car-part model would be needed for "front left door".
- Cost ranges come from the PKR estimate table in `api/app/vision.py`; they are estimates, not quotes.
- `bbox` is stored as `[x, y, width, height]` in pixels, with `(x, y)` as the top-left corner.

Current model:

- `car_damage_severity-cnfnt/3` — "car_damage_severity" by POB, Public Domain, Roboflow 2.0 Fast object detection.
- Classes: `minor`, `moderate`, `severe`. It classifies **severity**, not damage type, so detections map to type `other` and use the `other` cost row for that severity.
- Replace it with (or add) a model that exposes dent/scratch/crack classes when one is available, so type-specific cost estimates work.

Limitations:

- Free hosted models are public and rate-limited; expect cold starts and monthly credit caps.
- Public damage models vary in accuracy and class names. Test the chosen model on real pickup/return photos before the demo.
- Pickup-vs-return comparison (new damage only) is Phase 2; for now all detections are reported.

## Data model (planned)

### inspections
- `id` uuid pk
- `created_at` timestamptz default now()
- `vehicle_label` text
- `status` text (`draft` | `analyzing` | `complete` | `failed`)
- `report_token` text unique (share link)
- `summary` text
- `total_cost_min` integer
- `total_cost_max` integer

### inspection_photos
- `id` uuid pk
- `inspection_id` uuid fk -> inspections.id
- `kind` text (`pickup` | `return`)
- `storage_path` text
- `public_url` text
- `created_at` timestamptz default now()

### damages
- `id` uuid pk
- `inspection_id` uuid fk -> inspections.id
- `photo_id` uuid fk -> inspection_photos.id nullable
- `type` text (`dent` | `scratch` | `crack` | `broken_part` | `other`)
- `location` text
- `severity` text (`minor` | `moderate` | `severe`)
- `cost_min` integer (PKR)
- `cost_max` integer (PKR)
- `confidence` numeric
- `bbox` jsonb (x,y,w,h) nullable
- `is_new` boolean nullable (for pickup-vs-return comparison)

## API contract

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

Rules:
- Costs are PKR estimates, not quotes.
- `type`: `dent | scratch | crack | broken_part | other`.
- `severity`: `minor | moderate | severe`.
- `bbox`: `[x, y, width, height]` in pixels (top-left origin), nullable when the model does not return a box.
- Service should return safe empty result / clear error when analysis fails.

## Security / privacy notes

- No login; report access is by unguessable token.
- `ROBOFLOW_API_KEY` is server-side only (API).
- Supabase policies are demo-grade in early phases; tighten before production.
- Photos may contain plates/people; disclose storage/usage to customers.
