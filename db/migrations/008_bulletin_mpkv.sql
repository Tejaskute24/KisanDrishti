-- Allow MPKV crop advisory bulletins without altering existing rows or dates.
alter table bulletin drop constraint if exists bulletin_kind_check;
alter table bulletin
  add constraint bulletin_kind_check check (kind in ('rain', 'pest', 'water', 'crop_advisory'));

alter table bulletin drop constraint if exists bulletin_source_check;
alter table bulletin
  add constraint bulletin_source_check check (source in ('IMD', 'CWC', 'CROPSAP', 'MPKV'));
