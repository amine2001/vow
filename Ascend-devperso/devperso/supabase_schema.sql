-- =====================================================================
--  ASCEND — App de développement personnel
--  Script à coller dans Supabase > SQL Editor > New query > RUN
-- =====================================================================
create extension if not exists pgcrypto;

-- Profil (roue de la vie, préférences)
create table if not exists public.profiles (
  id uuid primary key references auth.users on delete cascade,
  display_name text,
  life_wheel jsonb default '{}'::jsonb,
  settings   jsonb default '{}'::jsonb,
  created_at timestamptz default now()
);

-- Objectifs
create table if not exists public.goals (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  title text not null,
  description text,
  why text,
  category text default 'Personnel',
  priority text default 'moyenne',
  target_date date,
  progress int default 0 check (progress between 0 and 100),
  status text default 'active' check (status in ('active','done','paused')),
  completed_at timestamptz,
  created_at timestamptz default now()
);

-- Étapes (jalons) d'un objectif
create table if not exists public.milestones (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  goal_id uuid not null references public.goals on delete cascade,
  title text not null,
  done boolean default false,
  position int default 0,
  created_at timestamptz default now()
);

-- Habitudes
create table if not exists public.habits (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  name text not null,
  category text default 'Personnel',
  color text default '#7c5cff',
  archived boolean default false,
  created_at timestamptz default now()
);

-- Check-ins quotidiens des habitudes
create table if not exists public.habit_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  habit_id uuid not null references public.habits on delete cascade,
  log_date date not null default current_date,
  created_at timestamptz default now(),
  unique (habit_id, log_date)
);

-- Journal (humeur, énergie, gratitude)
create table if not exists public.journal_entries (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  entry_date date not null default current_date,
  mood int check (mood between 1 and 5),
  energy int check (energy between 1 and 5),
  gratitude text,
  content text,
  created_at timestamptz default now()
);

-- Sessions de concentration (Pomodoro)
create table if not exists public.focus_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  minutes int not null,
  label text,
  created_at timestamptz default now()
);

-- Historique du coach IA
create table if not exists public.ai_messages (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  role text not null check (role in ('user','assistant')),
  content text not null,
  created_at timestamptz default now()
);

-- Index
create index if not exists idx_goals_user on public.goals(user_id);
create index if not exists idx_ms_goal on public.milestones(goal_id);
create index if not exists idx_logs_user_date on public.habit_logs(user_id, log_date);
create index if not exists idx_journal_user_date on public.journal_entries(user_id, entry_date);
create index if not exists idx_focus_user on public.focus_sessions(user_id, created_at);
create index if not exists idx_ai_user on public.ai_messages(user_id, created_at);

-- Sécurité : chaque utilisateur ne voit QUE ses propres données (RLS)
do $$
declare t text;
begin
  foreach t in array array['goals','milestones','habits','habit_logs','journal_entries','focus_sessions','ai_messages'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('drop policy if exists "own_rows" on public.%I', t);
    execute format('create policy "own_rows" on public.%I for all using (auth.uid() = user_id) with check (auth.uid() = user_id)', t);
  end loop;
end $$;

alter table public.profiles enable row level security;
drop policy if exists "own_profile" on public.profiles;
create policy "own_profile" on public.profiles for all using (auth.uid() = id) with check (auth.uid() = id);
