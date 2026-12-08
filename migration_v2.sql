-- =====================================================================
--  ASCEND v2 — migration (à exécuter UNE fois dans Supabase > SQL Editor)
--  Ajoute : icônes / routines / jours / « sauter » pour les habitudes,
--           et la table des tâches du planning (timeline).
-- =====================================================================

-- Habitudes : icône, moment de la journée, jours planifiés
alter table public.habits add column if not exists icon text default 'check';
alter table public.habits add column if not exists time_of_day text default 'any';
alter table public.habits add column if not exists days int[] default '{0,1,2,3,4,5,6}';

-- Check-ins : possibilité de « sauter » un jour sans casser la série
alter table public.habit_logs add column if not exists skipped boolean default false;

-- Tâches du planning quotidien
create table if not exists public.tasks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  title text not null,
  task_date date not null default current_date,
  start_time time,
  duration int default 30,
  done boolean default false,
  icon text default 'flag',
  color text default '#0A84FF',
  created_at timestamptz default now()
);
create index if not exists idx_tasks_user_date on public.tasks(user_id, task_date);

alter table public.tasks enable row level security;
drop policy if exists "own_rows" on public.tasks;
create policy "own_rows" on public.tasks for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

grant usage on schema public to authenticated;
grant select, insert, update, delete on public.tasks to authenticated;
