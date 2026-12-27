-- 003_farm.sql
create table field (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references app_user(id) on delete cascade,
  name text not null,
  area_acres numeric not null check (area_acres > 0 and area_acres < 1000)
);
create table crop_season (
  id uuid primary key default gen_random_uuid(),
  field_id uuid not null references field(id) on delete cascade,
  crop text not null,
  started_on date not null,
  closed_on date
);
create unique index one_open_season on crop_season (field_id) where closed_on is null;
