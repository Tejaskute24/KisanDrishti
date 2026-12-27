-- 004_ask.sql
create table ask_session (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references app_user(id) on delete cascade,
  slots jsonb not null,
  pending text,
  low_confidence_count int not null default 0,
  confirm_reject_count int not null default 0,
  expires_at timestamptz not null
);
create table verdict (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references app_user(id) on delete cascade,
  status text not null check (status in ('registered','restricted','banned','not_approved','unknown')),
  reason text,
  crop text not null,
  pest text,
  ingredient text,
  formulation text,
  registry_row_id bigint references registry_row(id),
  ban_rule_id bigint references ban_rule(id),
  wait_days int,
  source_as_on date,
  created_at timestamptz not null default now(),
  check (status <> 'registered' or registry_row_id is not null)
);
