-- Diagnostic portal: the Apps Script data-service link is read from kea_config (same table the energy-audit portal uses).
drop policy if exists kea_config_read on public.kea_config;
create policy kea_config_read on public.kea_config for select to anon, authenticated using (key in ('service_url','diag_service_url'));
alter table public.kea_config add constraint kea_config_diag_url_shape check (key <> 'diag_service_url' or value ~ '^https://script\.google\.com/macros/s/[A-Za-z0-9_-]+/exec$');
-- After deploying the web app (admin, once):
-- insert into public.kea_config(key, value) values ('diag_service_url', 'https://script.google.com/macros/s/<id>/exec')
--   on conflict (key) do update set value = excluded.value;
