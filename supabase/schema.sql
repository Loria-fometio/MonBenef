-- =====================================================================
-- MonBenef : schéma Supabase complet
-- À exécuter dans Supabase > SQL Editor > New query > Run
-- =====================================================================

-- ---------- Profils (table "users" du cahier des charges) ----------
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  name text not null default '',
  email text,
  phone text,
  created_at timestamptz not null default now()
);

alter table public.profiles enable row level security;

create policy "Users can view own profile" on public.profiles
  for select using (auth.uid() = id);
create policy "Users can update own profile" on public.profiles
  for update using (auth.uid() = id) with check (auth.uid() = id);

-- Crée automatiquement le profil à l'inscription
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer set search_path = public
as $$
begin
  insert into public.profiles (id, name, email, phone)
  values (
    new.id,
    coalesce(new.raw_user_meta_data->>'name', ''),
    new.raw_user_meta_data->>'real_email',
    new.raw_user_meta_data->>'phone'
  );
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------- Catégories de dépenses prédéfinies ----------
create table if not exists public.categories (
  id varchar(50) primary key,
  name varchar(50) not null,
  type varchar(10) not null check (type in ('depense')),
  icon varchar(10)
);

alter table public.categories enable row level security;
create policy "Categories are readable by everyone" on public.categories
  for select using (true);

insert into public.categories (id, name, type, icon) values
  ('matieres_premieres', 'Matières premières', 'depense', '🍌'),
  ('transport', 'Transport', 'depense', '🛵'),
  ('emballage', 'Emballage', 'depense', '🛍️'),
  ('equipement', 'Équipement', 'depense', '🍳'),
  ('autre', 'Autre', 'depense', '📦')
on conflict (id) do nothing;

-- ---------- Transactions (ventes et dépenses) ----------
create table if not exists public.transactions (
  id uuid default gen_random_uuid() primary key,
  user_id uuid references auth.users(id) on delete cascade not null default auth.uid(),
  type varchar(10) check (type in ('vente', 'depense')) not null,
  amount numeric(12,0) not null check (amount >= 1),          -- FCFA : pas de centimes
  category varchar(50) references public.categories(id),
  description text check (char_length(description) <= 200),
  created_at timestamptz default now() not null,
  -- Catégorie obligatoire pour les dépenses
  constraint depense_has_category check (type = 'vente' or category is not null)
);

create index if not exists idx_transactions_user_date on public.transactions(user_id, created_at desc);
create index if not exists idx_transactions_user_type on public.transactions(user_id, type);

alter table public.transactions enable row level security;

create policy "Users can view own transactions" on public.transactions
  for select using (auth.uid() = user_id);
create policy "Users can insert own transactions" on public.transactions
  for insert with check (auth.uid() = user_id);
create policy "Users can delete own transactions" on public.transactions
  for delete using (auth.uid() = user_id);
-- Pas de policy UPDATE : pas de modification dans le MVP

-- ---------- Budgets (un seul par période et par utilisateur) ----------
create table if not exists public.budgets (
  id uuid default gen_random_uuid() primary key,
  user_id uuid references auth.users(id) on delete cascade not null default auth.uid(),
  amount numeric(12,0) not null check (amount > 0),
  period varchar(10) check (period in ('day', 'week', 'month')) not null,
  created_at timestamptz default now() not null,
  unique (user_id, period)
);

alter table public.budgets enable row level security;

create policy "Users can manage own budgets" on public.budgets
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- ---------- RPC : résumé du tableau de bord ----------
-- Différence avec le document de conception : la fonction utilise auth.uid() au lieu
-- d'un paramètre p_user_id (sinon n'importe qui pourrait lire les totaux d'un autre
-- compte), et prend des timestamptz pour respecter le fuseau Africa/Douala calculé
-- côté appli.
create or replace function public.get_dashboard_summary(p_start timestamptz, p_end timestamptz)
returns json
language sql
stable
security invoker
set search_path = public
as $$
  select json_build_object(
    'total_ventes',    coalesce(sum(case when type = 'vente'   then amount end), 0),
    'total_depenses',  coalesce(sum(case when type = 'depense' then amount end), 0),
    'benefice',        coalesce(sum(case when type = 'vente' then amount else -amount end), 0),
    'nb_transactions', count(*)
  )
  from public.transactions
  where user_id = auth.uid()
    and created_at >= p_start
    and created_at <  p_end;
$$;

grant execute on function public.get_dashboard_summary(timestamptz, timestamptz) to authenticated;
