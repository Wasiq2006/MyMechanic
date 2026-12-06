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
[Next.js Web] ---- POST /analyze ----> [FastAPI AI Service]
        |                                      |
        | insert inspection + photos + damages  | vision model
        v                                      v
[Supabase Postgres] <------------------ damage JSON
        |
        v
[Report Page /report/<token>] -> customer share link
```

## Components

- **web/** (Next.js, App Router): home, camera, report UI. Talks to Supabase for data/storage and to API for analysis.
- **api/** (FastAPI): accepts image URLs, calls vision model, normalizes response to the damage schema.
- **Supabase**: Postgres for inspections/damages, Storage bucket for photos.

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
- Service should return safe empty result / clear error when analysis fails.

## Security / privacy notes

- No login; report access is by unguessable token.
- `VISION_API_KEY` is server-side only (API).
- Supabase policies are demo-grade in early phases; tighten before production.
- Photos may contain plates/people; disclose storage/usage to customers.
