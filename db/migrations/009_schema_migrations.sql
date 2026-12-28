-- 009_schema_migrations.sql
-- Tracks applied SQL migrations so apply_migrations.py can be re-run safely.
create table if not exists schema_migrations (
  filename text primary key,
  applied_at timestamptz not null default now()
);

alter table public.schema_migrations enable row level security;

insert into schema_migrations (filename) values
  ('001_registry.sql'),
  ('002_accounts.sql'),
  ('003_farm.sql'),
  ('004_ask.sql'),
  ('005_log.sql'),
  ('006_extras.sql'),
  ('007_lockdown.sql'),
  ('008_bulletin_mpkv.sql'),
  ('009_schema_migrations.sql')
on conflict (filename) do nothing;
