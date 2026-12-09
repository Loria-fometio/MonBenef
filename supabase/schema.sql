-- =====================================================================
-- MonBenef : schéma Supabase complet
-- À exécuter dans Supabase > SQL Editor > New query > Run
-- Ré-exécutable sans risque : met aussi à jour une base créée avec une ancienne version
-- (les opérations déjà saisies sont conservées).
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

drop policy if exists "Users can view own profile" on public.profiles;
create policy "Users can view own profile" on public.profiles
  for select using (auth.uid() = id);
drop policy if exists "Users can update own profile" on public.profiles;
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
  icon varchar(30) -- nom de l'icône Lucide
);

alter table public.categories alter column icon type varchar(30);

alter table public.categories enable row level security;
drop policy if exists "Categories are readable by everyone" on public.categories;
create policy "Categories are readable by everyone" on public.categories
  for select using (true);

insert into public.categories (id, name, type, icon) values
  ('matieres_premieres', 'Matières premières', 'depense', 'wheat'),
  ('transport', 'Transport', 'depense', 'bike'),
  ('emballage', 'Emballage', 'depense', 'shopping-bag'),
  ('loyer', 'Loyer', 'depense', 'store'),
  ('ticket', 'Ticket du marché', 'depense', 'ticket'),
  ('salaire', 'Salaire', 'depense', 'user-round'),
  ('electricite', 'Électricité, eau', 'depense', 'zap'),
  ('frais', 'Frais MoMo, OM', 'depense', 'smartphone'),
  ('equipement', 'Équipement', 'depense', 'cooking-pot'),
  ('autre', 'Autre', 'depense', 'box'),
  ('ecart_caisse', 'Écart de caisse', 'depense', 'scale')
on conflict (id) do update set name = excluded.name, icon = excluded.icon;

-- ---------- Carnet de crédit : clients ----------
create table if not exists public.customers (
  id uuid default gen_random_uuid() primary key,
  user_id uuid references auth.users(id) on delete cascade not null default auth.uid(),
  name varchar(80) not null check (char_length(trim(name)) > 0),
  phone varchar(20),
  created_at timestamptz default now() not null
);

create index if not exists idx_customers_user on public.customers(user_id, name);

alter table public.customers enable row level security;
drop policy if exists "Users can manage own customers" on public.customers;
create policy "Users can manage own customers" on public.customers
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- ---------- Opérations (ventes, dépenses, crédit, caisse, tontine…) ----------
-- Règles de chaque type : voir src/lib/ops.ts (effet sur le bénéfice et sur la caisse).
create table if not exists public.transactions (
  id uuid default gen_random_uuid() primary key,  -- généré par l'appli (saisie hors-ligne)
  user_id uuid references auth.users(id) on delete cascade not null default auth.uid(),
  type varchar(24) not null,  -- liste des types : contrainte transactions_type_check plus bas
  amount numeric(12,0) not null check (amount >= 1),          -- FCFA : pas de centimes
  category varchar(50) references public.categories(id),
  description text check (char_length(description) <= 200),
  wallet varchar(10),     -- poche : especes, momo, om (source d'un transfert)
  to_wallet varchar(10),  -- destination d'un transfert
  customer_id uuid references public.customers(id) on delete restrict,
  occurred_at timestamptz default now() not null,  -- date de l'opération, choisie par l'utilisatrice
  created_at timestamptz default now() not null    -- date de saisie
);

-- Mise à jour d'une table créée par une ancienne version (MVP : vente / dépense seulement)
alter table public.transactions alter column type type varchar(24);
alter table public.transactions add column if not exists wallet varchar(10);
alter table public.transactions add column if not exists to_wallet varchar(10);
alter table public.transactions add column if not exists customer_id uuid references public.customers(id) on delete restrict;
alter table public.transactions add column if not exists category_detail varchar(40);  -- précision de la catégorie « Autre »
alter table public.transactions add column if not exists occurred_at timestamptz;
update public.transactions set occurred_at = created_at where occurred_at is null;
alter table public.transactions alter column occurred_at set default now();
alter table public.transactions alter column occurred_at set not null;

-- Contraintes (re)créées avec les nouveaux types d'opération
alter table public.transactions drop constraint if exists transactions_type_check;
alter table public.transactions drop constraint if exists transactions_wallet_check;
alter table public.transactions drop constraint if exists transactions_to_wallet_check;
alter table public.transactions drop constraint if exists depense_has_category;
alter table public.transactions drop constraint if exists credit_has_customer;
alter table public.transactions drop constraint if exists transfert_has_wallets;
alter table public.transactions add constraint transactions_type_check check (type in (
  'vente', 'vente_credit', 'remboursement_client', 'depense', 'achat_stock', 'perte',
  'retrait_perso', 'apport', 'epargne', 'tontine_recue', 'pret_recu', 'remboursement_pret', 'transfert'
));
alter table public.transactions add constraint transactions_wallet_check check (wallet in ('especes', 'momo', 'om'));
alter table public.transactions add constraint transactions_to_wallet_check check (to_wallet in ('especes', 'momo', 'om'));
alter table public.transactions add constraint depense_has_category check (type <> 'depense' or category is not null);
alter table public.transactions add constraint credit_has_customer check (type not in ('vente_credit', 'remboursement_client') or customer_id is not null);
alter table public.transactions add constraint transfert_has_wallets check (type <> 'transfert' or (wallet is not null and to_wallet is not null and wallet <> to_wallet));

create index if not exists idx_transactions_user_date on public.transactions(user_id, occurred_at desc);
create index if not exists idx_transactions_user_type on public.transactions(user_id, type);
create index if not exists idx_transactions_customer on public.transactions(customer_id) where customer_id is not null;

alter table public.transactions enable row level security;

drop policy if exists "Users can view own transactions" on public.transactions;
create policy "Users can view own transactions" on public.transactions
  for select using (auth.uid() = user_id);
drop policy if exists "Users can insert own transactions" on public.transactions;
create policy "Users can insert own transactions" on public.transactions
  for insert with check (auth.uid() = user_id);
drop policy if exists "Users can update own transactions" on public.transactions;
create policy "Users can update own transactions" on public.transactions
  for update using (auth.uid() = user_id) with check (auth.uid() = user_id);
drop policy if exists "Users can delete own transactions" on public.transactions;
create policy "Users can delete own transactions" on public.transactions
  for delete using (auth.uid() = user_id);

-- Un client ne peut être lié qu'à une opération de la même utilisatrice
create or replace function public.check_customer_owner()
returns trigger
language plpgsql
security invoker
set search_path = public
as $$
begin
  if new.customer_id is not null and not exists (
    select 1 from public.customers c where c.id = new.customer_id and c.user_id = new.user_id
  ) then
    raise exception 'customer does not belong to user';
  end if;
  return new;
end;
$$;

drop trigger if exists transactions_customer_owner on public.transactions;
create trigger transactions_customer_owner
  before insert or update on public.transactions
  for each row execute function public.check_customer_owner();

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

drop policy if exists "Users can manage own budgets" on public.budgets;
create policy "Users can manage own budgets" on public.budgets
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- Ancienne fonction du MVP, plus utilisée
drop function if exists public.get_dashboard_summary(timestamptz, timestamptz);

-- Note : les totaux (bénéfice, caisse par poche, carnet de crédit) sont calculés par l'appli
-- à partir des opérations (src/lib/ops.ts), pour que les règles métier restent au même endroit
-- et fonctionnent aussi hors-ligne. La fonction get_dashboard_summary du document de conception
-- n'est donc plus utilisée.
