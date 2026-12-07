-- Khandaker Altaf Agro: Supabase schema
-- Run this entire file in Supabase SQL Editor before using the website.

create extension if not exists pgcrypto;

create table if not exists public.farms (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  farm_type text not null unique check (farm_type in ('dairy','poultry')),
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

insert into public.farms(name,farm_type,is_active)
values ('Khandaker Altaf Agro - Dairy','dairy',true),
       ('Khandaker Altaf Agro - Poultry','poultry',false)
on conflict (farm_type) do nothing;

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text,
  role text not null default 'employee' check (role in ('owner','manager','employee')),
  created_at timestamptz not null default now()
);

create table if not exists public.transactions (
  id uuid primary key default gen_random_uuid(),
  farm_id uuid not null references public.farms(id),
  transaction_date date not null default current_date,
  type text not null check (type in ('income','expense','owner_deposit','owner_withdrawal')),
  category text not null,
  amount numeric(14,2) not null check (amount > 0),
  quantity numeric(14,3),
  unit text,
  counterparty text,
  notes text,
  created_by uuid references auth.users(id),
  created_at timestamptz not null default now()
);

create index if not exists transactions_farm_date_idx on public.transactions(farm_id, transaction_date desc);
create index if not exists transactions_category_idx on public.transactions(category);

-- New signups get the least-privileged role. Promote the first account to owner manually below.
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public
as $$
begin
  insert into public.profiles(id, full_name, role)
  values (new.id, coalesce(new.raw_user_meta_data->>'full_name',''), 'employee')
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
for each row execute procedure public.handle_new_user();

create or replace function public.current_user_role()
returns text language sql stable security definer set search_path = public
as $$
  select role from public.profiles where id = auth.uid()
$$;

alter table public.farms enable row level security;
alter table public.profiles enable row level security;
alter table public.transactions enable row level security;

drop policy if exists "Authenticated users can view farms" on public.farms;
create policy "Authenticated users can view farms" on public.farms
for select to authenticated using (true);

drop policy if exists "Users can view own profile and owner can view all" on public.profiles;
create policy "Users can view own profile and owner can view all" on public.profiles
for select to authenticated using (id = auth.uid() or public.current_user_role() = 'owner');

drop policy if exists "Owner can manage profiles" on public.profiles;
create policy "Owner can manage profiles" on public.profiles
for update to authenticated using (public.current_user_role() = 'owner')
with check (public.current_user_role() = 'owner');

drop policy if exists "Authorized users can read transactions" on public.transactions;
create policy "Authorized users can read transactions" on public.transactions
for select to authenticated using (public.current_user_role() in ('owner','manager','employee'));

drop policy if exists "Owner and manager can add transactions" on public.transactions;
create policy "Owner and manager can add transactions" on public.transactions
for insert to authenticated with check (
  created_by = auth.uid() and public.current_user_role() in ('owner','manager','employee')
);

drop policy if exists "Owner and manager can update transactions" on public.transactions;
create policy "Owner and manager can update transactions" on public.transactions
for update to authenticated using (public.current_user_role() in ('owner','manager'))
with check (public.current_user_role() in ('owner','manager'));

drop policy if exists "Owner and manager can delete transactions" on public.transactions;
create policy "Owner and manager can delete transactions" on public.transactions
for delete to authenticated using (public.current_user_role() in ('owner','manager'));

-- IMPORTANT: After creating your first login, find its UUID in Authentication > Users.
-- Replace YOUR_USER_UUID below, then run this separately to make yourself the Owner:
-- update public.profiles set role = 'owner', full_name = 'Khandaker Sabbir Hossain'
-- where id = 'YOUR_USER_UUID';
