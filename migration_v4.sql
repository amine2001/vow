-- =====================================================================
--  ASCEND v4 — liaison avec l'extension « Ascend Sync » (Coursera)
--  À exécuter UNE fois dans Supabase > SQL Editor (après migration_v3.sql)
--  Chaque cours / élément Coursera garde son identifiant : pas de doublons.
-- =====================================================================
alter table public.courses add column if not exists external_id text;
alter table public.lessons add column if not exists external_id text;
create unique index if not exists courses_user_ext on public.courses(user_id, external_id);
create unique index if not exists lessons_course_ext on public.lessons(course_id, external_id);
