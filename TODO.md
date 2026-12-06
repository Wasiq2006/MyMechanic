# TODO

Owners: Wasiq (infra/CI/deploy/docs), Amal (home/report), Talha (camera/upload), Sumaid (AI service).

## Phase 1 - functional core

- [ ] [Amal] Home page with recent inspections
- [ ] [Talha] Camera page: capture or upload car photos from a phone
- [ ] [Sumaid] AI backend: analyze photos and return damage type, location, severity, and repair cost range
  - [x] Roboflow client + class/cost/severity mapping foundation
  - [x] Select initial free Roboflow model: `car_damage_severity-cnfnt/3` (severity: minor/moderate/severe)
  - [x] Smoke-test the model with a real API key and damaged-car photos
  - [x] Authenticate with `Authorization: Bearer` only (keep the key out of URLs/logs)
  - [ ] Evaluate a model with dent/scratch/crack classes (current model classifies severity only)
  - [ ] Define/validate the PKR cost table with the team
  - [ ] Handle timeouts, rate limits, and failed predictions
- [ ] [Amal] Report page with a shareable link

## Phase 2 - extras

- [ ] Pickup vs return comparison (flag only new damage)
- [ ] Annotated images with damage boxes
- [ ] PDF report download
- [ ] "Get repair quotes" request to partner mechanics
- [ ] Dashboard stats (inspections, damages found, estimated cost protected)
- [ ] Anonymous device session

## Foundation / infra

- [x] Create Next.js web scaffold
- [ ] [Wasiq] Add Supabase schema (`supabase/schema.sql`) and storage bucket setup
- [ ] [Wasiq] Add FastAPI service skeleton (`api/`)
- [ ] [Wasiq] Add CI workflows (web lint/build, api ruff/pytest)
- [ ] [Wasiq] Add environment examples and deployment config
- [ ] [Wasiq] Connect web to Supabase and API
