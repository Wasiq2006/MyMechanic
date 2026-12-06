-- MyMechanic Supabase schema (demo-grade)
-- Run in Supabase SQL editor.

create extension if not exists pgcrypto;

-- Inspections
create table if not exists public.inspections (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  vehicle_label text not null default '',
  status text not null default 'draft' check (status in ('draft', 'analyzing', 'complete', 'failed')),
  report_token text not null unique default encode(gen_random_bytes(16), 'hex'),
  summary text,
  total_cost_min integer,
  total_cost_max integer
);

-- Photos captured for an inspection
create table if not exists public.inspection_photos (
  id uuid primary key default gen_random_uuid(),
  inspection_id uuid not null references public.inspections(id) on delete cascade,
  kind text not null check (kind in ('pickup', 'return')),
  storage_path text not null,
  public_url text,
  created_at timestamptz not null default now()
);

-- AI-detected damages
create table if not exists public.damages (
  id uuid primary key default gen_random_uuid(),
  inspection_id uuid not null references public.inspections(id) on delete cascade,
  photo_id uuid references public.inspection_photos(id) on delete set null,
  type text not null check (type in ('dent', 'scratch', 'crack', 'broken_part', 'other')),
  location text not null default '',
  severity text not null check (severity in ('minor', 'moderate', 'severe')),
  cost_min integer not null default 0,
  cost_max integer not null default 0,
  confidence numeric(4,3),
  bbox jsonb,
  is_new boolean,
  created_at timestamptz not null default now()
);

create index if not exists inspection_photos_inspection_id_idx on public.inspection_photos(inspection_id);
create index if not exists damages_inspection_id_idx on public.damages(inspection_id);
create index if not exists inspections_report_token_idx on public.inspections(report_token);

-- Storage bucket for car photos
insert into storage.buckets (id, name, public)
values ('car-photos', 'car-photos', true)
on conflict (id) do nothing;

-- DEMO-GRADE POLICIES. Tighten before production.
-- These allow anonymous web clients to create/read demo data.

alter table public.inspections enable row level security;
alter table public.inspection_photos enable row level security;
alter table public.damages enable row level security;

drop policy if exists "public read inspections" on public.inspections;
create policy "public read inspections" on public.inspections
  for select using (true);
drop policy if exists "public insert inspections" on public.inspections;
create policy "public insert inspections" on public.inspections
  for insert with check (true);
drop policy if exists "public update inspections" on public.inspections;
create policy "public update inspections" on public.inspections
  for update using (true);

drop policy if exists "public read inspection_photos" on public.inspection_photos;
create policy "public read inspection_photos" on public.inspection_photos
  for select using (true);
drop policy if exists "public insert inspection_photos" on public.inspection_photos;
create policy "public insert inspection_photos" on public.inspection_photos
  for insert with check (true);

drop policy if exists "public read damages" on public.damages;
create policy "public read damages" on public.damages
  for select using (true);
drop policy if exists "public insert damages" on public.damages;
create policy "public insert damages" on public.damages
  for insert with check (true);

-- Storage policies for car-photos bucket (demo-grade)
drop policy if exists "public read car photos" on storage.objects;
create policy "public read car photos" on storage.objects
  for select using (bucket_id = 'car-photos');
drop policy if exists "public upload car photos" on storage.objects;
create policy "public upload car photos" on storage.objects
  for insert with check (bucket_id = 'car-photos');

-- Make PostgREST pick up new tables/policies immediately.
notify pgrst, 'reload schema';
