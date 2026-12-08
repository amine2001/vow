-- =====================================================================
--  ASCEND v3 — Formations (certifications Coursera & co)
--  À exécuter UNE fois dans Supabase > SQL Editor (après migration_v2.sql)
-- =====================================================================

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
