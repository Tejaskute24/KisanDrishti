-- Demo organisation seed (no public signup for FPO/buyer accounts).
-- Replace placeholder hashes before running in any non-local environment.

insert into organisation (id, kind, name, plan, join_code)
values
  ('00000000-0000-0000-0000-000000000101', 'fpo', 'Sample FPO Nashik', 'pilot', 'SAMPLEFPO1'),
  ('00000000-0000-0000-0000-000000000102', 'buyer', 'Sample Buyer Agri', 'pilot', 'SAMPLEBUY1')
on conflict (join_code) do nothing;
