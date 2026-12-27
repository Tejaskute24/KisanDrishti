-- 006_extras.sql
create table guidance (
  id bigserial primary key,
  crop text not null,
  input_kind text not null check (input_kind in ('fertiliser','organic')),
  name text not null,
  qty_per_acre numeric not null check (qty_per_acre > 0),
  unit text not null,
  source_name text not null,
  page text not null,
  url text not null,
  verified_at timestamptz
);
create table help_contact (
  id bigserial primary key,
  district text not null,
  name text not null,
  phone text not null,
  source_url text not null
);
create table tts_cache (
  key text primary key,           -- sha256(lang|text|voice)
  audio bytea not null,
  mime text not null default 'audio/wav'
);
create table notice (
  id bigserial primary key,
  user_id uuid not null references app_user(id) on delete cascade,
  spray_id uuid not null references spray_log(id) on delete cascade,
  kind text not null check (kind in ('since_banned','label_changed')),
  created_at timestamptz not null default now(),
  unique (spray_id, kind)
);
