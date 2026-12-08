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

-- Accès API pour les utilisateurs connectés (les nouveaux projets Supabase ne le donnent plus automatiquement).
-- RLS ci-dessus garantit que chacun ne voit que ses propres lignes.
grant usage on schema public to authenticated;
grant select, insert, update, delete on
  public.profiles, public.goals, public.milestones, public.habits,
  public.habit_logs, public.journal_entries, public.focus_sessions, public.ai_messages
to authenticated;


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


-- Certification / programme (ex : Google Data Analytics, Learning How to Learn)
create table if not exists public.programs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  title text not null,
  provider text default 'Coursera',
  url text,
  icon text default 'graduation',
  color text default '#FF375F',
  target_date date,
  weekly_minutes int default 300,
  status text default 'active' check (status in ('active','paused','done')),
  certificate_url text,
  created_at timestamptz default now()
);

-- Cours d'une certification (un certificat professionnel = plusieurs cours)
create table if not exists public.courses (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  program_id uuid not null references public.programs on delete cascade,
  title text not null,
  url text,
  position int default 0,
  created_at timestamptz default now()
);

-- Leçons : vidéos, lectures, quiz, évaluations par les pairs, labs
create table if not exists public.lessons (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  course_id uuid not null references public.courses on delete cascade,
  module_no int default 1,
  module_title text,
  title text not null,
  kind text default 'video',
  minutes int default 0,
  optional boolean default false,
  position int default 0,
  done boolean default false,
  done_at timestamptz,
  note text,
  created_at timestamptz default now()
);

create index if not exists idx_programs_user on public.programs(user_id);
create index if not exists idx_courses_program on public.courses(program_id);
create index if not exists idx_lessons_course on public.lessons(course_id, module_no, position);

-- Sessions de focus rattachées à une certification
alter table public.focus_sessions add column if not exists program_id uuid references public.programs on delete set null;

-- Sécurité : chacun ne voit que ses lignes
do $$
declare t text;
begin
  foreach t in array array['programs','courses','lessons'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('drop policy if exists "own_rows" on public.%I', t);
    execute format('create policy "own_rows" on public.%I for all using (auth.uid() = user_id) with check (auth.uid() = user_id)', t);
  end loop;
end $$;

grant usage on schema public to authenticated;
grant select, insert, update, delete on public.programs, public.courses, public.lessons to authenticated;

alter table public.courses add column if not exists external_id text;
alter table public.lessons add column if not exists external_id text;
create unique index if not exists courses_user_ext on public.courses(user_id, external_id);
create unique index if not exists lessons_course_ext on public.lessons(course_id, external_id);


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
