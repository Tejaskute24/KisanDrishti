-- 005_log.sql
create table spray_log (
  id uuid primary key default gen_random_uuid(),
  season_id uuid not null references crop_season(id) on delete cascade,
  user_id uuid not null references app_user(id) on delete cascade,
  verdict_id uuid not null references verdict(id) on delete cascade,
  sprayed_on date not null,
  client_key uuid not null,
  corrected_at timestamptz,
  created_at timestamptz not null default now(),
  unique (user_id, client_key)
);
create index spray_by_season on spray_log (season_id) where corrected_at is null;

create table bulletin (
  id bigserial primary key,
  kind text not null check (kind in ('rain','pest','water')),
  source text not null check (source in ('IMD','CWC','CROPSAP')),
  district text not null,
  crop text,
  pest text,
  body jsonb not null,            -- {"mr":..,"hi":..,"en":..}; original quoted
  url text not null,
  issued_on date not null,
  valid_to date,
  fetched_at timestamptz not null default now(),
  is_sample boolean not null default false,
  check (kind <> 'rain' or valid_to is not null),
  unique nulls not distinct (source, district, kind, issued_on, url, crop, pest)
);

create table lot (
  id uuid primary key default gen_random_uuid(),
  season_id uuid not null references crop_season(id) on delete cascade,
  user_id uuid not null references app_user(id) on delete cascade,
  quantity_kg numeric not null check (quantity_kg > 0),
  declaration jsonb not null,     -- snapshot, never edited
  created_at timestamptz not null default now()
);
create table lot_share (
  lot_id uuid not null references lot(id) on delete cascade,
  org_id uuid not null references organisation(id) on delete cascade,
  granted_at timestamptz not null default now(),
  revoked_at timestamptz,
  primary key (lot_id, org_id)
);
