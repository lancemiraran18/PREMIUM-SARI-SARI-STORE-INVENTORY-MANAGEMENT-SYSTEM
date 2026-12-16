# Tindahan: Sari-Sari Store Inventory

1. Create a free project at supabase.com. Open **SQL Editor**, paste `supabase/schema.sql`, and run it.
2. In **Project Settings > API**, copy the Project URL and the *publishable (anon)* key into `js/config.js`. Never use the service_role key in this app.
3. Serve the folder (`npx serve .` or any static host) and open it. **The first account you create becomes the administrator.**
4. Other accounts start as `cashier`. To change a role, run in the SQL Editor: `update profiles set role='inventory' where id='<user id>';`
5. USB scanners type the code and press Enter. On the Sales / POS page the scanner field keeps focus, so consecutive scans just work.

Security: all permissions are enforced by Row Level Security and the `checkout` / `adjust_stock` database functions. Sales and stock movements cannot be written directly from the browser.

Backups: CSV export is not a full backup. Use Supabase's built-in daily backups (paid plans) or run `supabase db dump -f backup.sql` with the Supabase CLI, and restore with `psql`.
