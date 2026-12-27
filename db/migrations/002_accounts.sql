-- 002_accounts.sql
create table app_user (
  id uuid primary key default gen_random_uuid(),
  role text not null check (role in ('farmer','fpo','buyer')),
  lang text not null default 'mr' check (lang in ('mr','hi','en')),
  district text,
  email text unique,
  password_hash text,
  device_secret_hash text,
  created_at timestamptz not null default now()
);
create table refresh_token (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references app_user(id) on delete cascade,
  family_id uuid not null,
  token_hash text not null unique,
  expires_at timestamptz not null,
  used_at timestamptz,
  revoked_at timestamptz
);
create table organisation (
  id uuid primary key default gen_random_uuid(),
  kind text not null check (kind in ('fpo','buyer')),
  name text not null,
  plan text not null default 'pilot',
  join_code text not null unique
);
create table org_member (
  org_id uuid not null references organisation(id) on delete cascade,
  user_id uuid not null references app_user(id) on delete cascade,
  primary key (org_id, user_id)
);
