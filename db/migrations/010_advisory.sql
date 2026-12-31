-- 010_advisory.sql
-- Verified crop advisories (only rows with verified_by and verified_at are served).
create table if not exists advisory (
  id bigserial primary key,
  crop text not null,
  topic text not null,
  body jsonb not null,               -- {"mr": "...", "hi": "...", "en": "..."}
  source_name text not null,
  url text not null,
  page text,
  published_on date,
  verified_by text,
  verified_at timestamptz,
  created_at timestamptz not null default now(),
  check ((verified_at is null) = (verified_by is null)),
  unique (crop, topic, source_name, url)
);

create index if not exists advisory_lookup on advisory (lower(crop), lower(topic))
  where verified_at is not null;

alter table public.advisory enable row level security;
