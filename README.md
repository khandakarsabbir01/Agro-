# Khandaker Altaf Agro Management System

A responsive React + Supabase starter for dairy accounting, with a future poultry-farm switch.

## Included
- Email/password login
- Owner / Manager / Employee role foundation
- Dairy and future poultry farm records
- Income, expenses, owner deposits and owner withdrawals
- Milk quantity and sales amount
- Monthly dashboard, yearly chart and CSV export
- Supabase Row Level Security policies

## Setup
1. Create a project at https://supabase.com
2. Open Supabase SQL Editor and run `supabase/schema.sql`.
3. Create the first user from the app after configuring environment variables.
4. In Supabase Dashboard > Authentication > Users, copy your user UUID.
5. In SQL Editor, run:
   ```sql
   update public.profiles
   set role = 'owner', full_name = 'Khandaker Sabbir Hossain'
   where id = 'PASTE_YOUR_USER_UUID';
   ```
6. Copy `.env.example` to `.env` and set:
   - `VITE_SUPABASE_URL`
   - `VITE_SUPABASE_ANON_KEY` (the public anon/publishable key, never the service-role key)
7. Install Node.js, then run:
   ```bash
   npm install
   npm run dev
   ```
8. For production, run `npm run build` and deploy the `dist` folder to a static host (e.g. Vercel or Netlify).

## Important notes
- The app currently displays up to the latest 500 transactions for dashboard calculations. Pagination should be added before very large-scale use.
- Employee role currently permits adding and viewing transactions; update/delete are restricted to Owner and Manager by RLS.
- The employee interface is a foundation; per-user permissions and dedicated staff management screens can be expanded.
- Do not put Supabase service-role keys in frontend code.
- Set Supabase Auth email confirmation and password policies appropriately.
