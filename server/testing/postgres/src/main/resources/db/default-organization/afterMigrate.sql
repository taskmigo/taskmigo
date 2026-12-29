-- Work needs an owner. The migration application creates this Organization; tests that do not run it add this location.
insert into organizations (id, organization_key, name, created_at)
values ('00000000-0000-5000-8000-000000000001', 'default', 'Default Organization', current_timestamp)
on conflict do nothing;
