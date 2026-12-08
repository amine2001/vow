-- =====================================================================
--  ASCEND v5 — Argent (dépenses, revenus, charges fixes)
--  À exécuter UNE fois dans Supabase > SQL Editor
-- =====================================================================

-- Charges et revenus fixes (loyer, internet, abonnements, salaire…) ajoutés automatiquement chaque mois
create table if not exists public.money_recurring (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  name text not null,
  amount numeric(12,2) not null check (amount >= 0),
  type text not null default 'expense' check (type in ('expense','income')),
  category text not null default 'Factures',
  day_of_month int not null default 1 check (day_of_month between 1 and 28),
  active boolean not null default true,
  created_at timestamptz default now()
);

-- Transactions
create table if not exists public.money_tx (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  tx_date date not null default current_date,
  amount numeric(12,2) not null check (amount >= 0),
  type text not null default 'expense' check (type in ('expense','income')),
  category text not null default 'Autres',
  note text,
  recurring_id uuid references public.money_recurring on delete set null,
  created_at timestamptz default now()
);
create index if not exists idx_money_tx_user_date on public.money_tx(user_id, tx_date);

do $$
declare t text;
begin
  foreach t in array array['money_tx','money_recurring'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('drop policy if exists "own_rows" on public.%I', t);
    execute format('create policy "own_rows" on public.%I for all using (auth.uid() = user_id) with check (auth.uid() = user_id)', t);
  end loop;
end $$;

grant usage on schema public to authenticated;
grant select, insert, update, delete on public.money_tx, public.money_recurring to authenticated;
