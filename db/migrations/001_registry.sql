-- 001_registry.sql
create table registry_source (
  id bigserial primary key,
  list_kind text not null check (list_kind in ('use','banned','registered')),
  as_on date not null,
  file_sha256 text not null check (length(file_sha256) = 64),
  url text not null,
  active boolean not null default false,
  ban_list_complete boolean not null default false,
  unique (list_kind, file_sha256)
);
create unique index one_active_source on registry_source (list_kind) where active;

create table registry_row (
  id bigserial primary key,
  source_id bigint not null references registry_source(id),
  page int not null check (page > 0),
  row_no int not null check (row_no > 0),
  crop text not null,
  pest text not null,
  ingredient text not null,
  formulation text not null,
  percent numeric check (percent > 0 and percent <= 100),
  dose_ai_g_per_ha numeric check (dose_ai_g_per_ha > 0),
  dose_product_per_ha numeric check (dose_product_per_ha > 0),
  dose_product_unit text check (dose_product_unit in ('ml','g')),
  dose_text text not null,
  wait_days int check (wait_days >= 0),        -- null means unknown
  verified_by text,
  verified_at timestamptz,
  check ((verified_at is null) = (verified_by is null)),
  unique (source_id, page, row_no, pest)
);
create index registry_lookup on registry_row (crop, ingredient, pest);

create table ban_rule (
  id bigserial primary key,
  source_id bigint not null references registry_source(id),
  ingredient text not null,
  crop text,                                   -- null means all crops
  status text not null check (status in ('banned','restricted')),
  notification_ref text,
  effective_on date,
  note text not null,
  page int not null,
  verified_at timestamptz
);
create index ban_lookup on ban_rule (ingredient);

create table crop_coverage (
  source_id bigint not null references registry_source(id),
  crop text not null,
  complete boolean not null default false,
  primary key (source_id, crop)
);

create table brand_map (
  id bigserial primary key,
  alias text not null,
  lang text not null check (lang in ('mr','hi','en')),
  ingredient text not null,
  formulation text,
  checked_by text not null,
  unique (alias, lang, ingredient)
);
