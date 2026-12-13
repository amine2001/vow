-- VOW: read-only check of which migrations exist in this database. Changes nothing.
with col(t, c) as (select table_name, column_name from information_schema.columns where table_schema = 'public')
select migration, item, ok from (values
  ('0 schema', 'table profiles',             to_regclass('public.profiles') is not null),
  ('0 schema', 'table goals',                to_regclass('public.goals') is not null),
  ('v2',       'table tasks',                to_regclass('public.tasks') is not null),
  ('v2',       'column habits.days',         exists(select 1 from col where t = 'habits' and c = 'days')),
  ('v2',       'column habit_logs.skipped',  exists(select 1 from col where t = 'habit_logs' and c = 'skipped')),
  ('v3',       'table lessons',              to_regclass('public.lessons') is not null),
  ('v3',       'column focus_sessions.program_id', exists(select 1 from col where t = 'focus_sessions' and c = 'program_id')),
  ('v4',       'column lessons.external_id', exists(select 1 from col where t = 'lessons' and c = 'external_id')),
  ('v5',       'table money_tx',             to_regclass('public.money_tx') is not null),
  ('v5',       'table money_recurring',      to_regclass('public.money_recurring') is not null),
  ('v6',       'table leaderboard',          to_regclass('public.leaderboard') is not null),
  ('v7',       'column tasks.done_at',       exists(select 1 from col where t = 'tasks' and c = 'done_at')),
  ('v7',       'column leaderboard.regularity', exists(select 1 from col where t = 'leaderboard' and c = 'regularity')),
  ('v7',       'table urge_logs',            to_regclass('public.urge_logs') is not null),
  ('v7',       'function refresh_my_score',  to_regprocedure('public.refresh_my_score(text,text)') is not null),
  ('v8',       'table member_info',          to_regclass('public.member_info') is not null),
  ('v8',       'table onboarding',           to_regclass('public.onboarding') is not null),
  ('v8',       'trigger vow_new_member',     exists(select 1 from pg_trigger where tgname = 'vow_new_member')),
  ('v9',       'table ai_usage',             to_regclass('public.ai_usage') is not null),
  ('v9',       'function vow_ai_hit',        to_regprocedure('public.vow_ai_hit()') is not null)
) as m(migration, item, ok)
union all
select 'RLS', c.relname, c.relrowsecurity
from pg_class c join pg_namespace n on n.oid = c.relnamespace
where n.nspname = 'public' and c.relkind = 'r'
order by 1, 2;
