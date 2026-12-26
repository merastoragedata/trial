# Data service: one-time set-up

The portal reads and writes the Google Sheet "Diagnostic Test Data Karjat" through a small Apps Script web app.
Results typed on the portal go into the right row of the right tab with the sheet's own formulas
(corrected tan δ, Δ tan δ, Δ C, CRM mV, TDCG) and the block's Next Due Date formula is extended.
Results typed directly in the sheet reach the portal within about 15 seconds.

1. Open the sheet → **Extensions → Apps Script**.
2. Replace `Code.gs` with `apps-script/Code.gs` from this repo. In Project Settings tick
   "Show appsscript.json" and paste `apps-script/appsscript.json`.
3. Select the function **setup** → **Run** → allow access. It installs the edit/change triggers and a 5-minute check.
4. **Deploy → New deployment → Web app**: Execute as **Me**, Who has access **Anyone** → Deploy. Copy the `/exec` link.
5. Store the link (never commit it): in Supabase SQL editor (project msetcl-prod)
   ```sql
   insert into public.kea_config(key, value) values ('diag_service_url', '<the /exec link>')
     on conflict (key) do update set value = excluded.value;
   ```
   Or an admin can paste it once in the portal (header chip → Advanced) for their own browser.

Sign-in uses the EPM accounts of the energy-audit portal: admin → Admin, user → Operator, viewer → view only.
Every save is logged in the hidden tab `Portal_Log`.

When `Code.gs` changes: Deploy → Manage deployments → edit → Version: New version (the link stays the same).

## Update of 26 Dec 2026 (autosave, equipment details, nameplate uploads)
Paste the new `Code.gs` and `appsscript.json`, run **setup** once more (it asks for Google Drive access, used only
for the folder "Karjat diagnostic portal · nameplates"), then Deploy → Manage deployments → edit → Version: New version.
The service then creates two tabs on first use: `Portal_Equipment` (equipment details typed on the portal) and
`Portal_Files` (uploaded nameplate photos and PDFs). Until then the portal keeps these on the device and sends them later.
