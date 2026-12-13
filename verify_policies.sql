-- =====================================================================
--  VOW: read-only security check of the live database (RLS, policies, function rights).
--  Paste into Supabase > SQL Editor and run. It only reads the catalog: it changes nothing.
--
--  One row per check: section | object | detail | status
--    status = OK        matches the expected configuration
--    status = MISSING   expected object or protection not found
--    status = REVIEW    differs from what VOW expects: send me this row before changing anything
--    status = INFO      for information
--  Rows are sorted with problems first.
-- =====================================================================
with
expected_tables(t, owner_col) as (values
  ('profiles','id'), ('goals','user_id'), ('milestones','user_id'), ('habits','user_id'), ('habit_logs','user_id'),
  ('journal_entries','user_id'), ('focus_sessions','user_id'), ('ai_messages','user_id'), ('tasks','user_id'),
  ('programs','user_id'), ('courses','user_id'), ('lessons','user_id'), ('money_tx','user_id'), ('money_recurring','user_id'),
  ('urge_logs','user_id'), ('member_info','user_id'), ('onboarding','user_id'), ('ai_usage','user_id'), ('leaderboard','user_id')),
cmds(cmd) as (values ('SELECT'), ('INSERT'), ('UPDATE'), ('DELETE')),
-- What each table must allow its owner to do. leaderboard: everyone signed in reads; scores are written by the server only.
expected_access(t, cmd, rule) as (
  select t, cmd, 'own' from expected_tables, cmds where t not in ('leaderboard', 'ai_usage')
  union all values ('leaderboard','SELECT','all_authenticated'), ('leaderboard','DELETE','own'), ('ai_usage','SELECT','own')),
pol as (
  select tablename as t, policyname, cmd, roles::text as roles,
         regexp_replace(coalesce(qual, ''), '[\s()]', '', 'g') as q,
         regexp_replace(coalesce(with_check, ''), '[\s()]', '', 'g') as wc
  from pg_policies where schemaname = 'public'),
pol_by_cmd as (  -- a policy "for all" covers the four commands
  select p.*, c.cmd as for_cmd from pol p join cmds c on p.cmd = 'ALL' or p.cmd = c.cmd),
own_expr(t, e) as (select t, 'auth.uid=' || owner_col from expected_tables),
rls as (
  select c.relname as t, c.relrowsecurity as on_
  from pg_class c join pg_namespace n on n.oid = c.relnamespace
  where n.nspname = 'public' and c.relkind = 'r'),
checks as (
  -- 1. RLS enabled on every expected table
  select '1 RLS' as section, e.t as object, 'row level security' as detail,
         case when r.t is null then 'MISSING' when r.on_ then 'OK' else 'REVIEW' end as status
  from expected_tables e left join rls r on r.t = e.t
  union all
  -- 1b. tables not in the expected list (created later or by hand)
  select '1 RLS', r.t, 'unexpected table, RLS ' || case when r.on_ then 'on' else 'OFF' end,
         case when r.on_ then 'INFO' else 'REVIEW' end
  from rls r where r.t not in (select t from expected_tables)
  union all
  -- 2. every expected access is granted by a policy with the right condition
  select '2 policies', a.t, a.cmd || ' (' || a.rule || ')',
         case when exists (
                select 1 from pol_by_cmd p join own_expr o on o.t = p.t
                where p.t = a.t and p.for_cmd = a.cmd and (
                  (a.rule = 'own' and p.q in (o.e, replace(o.e, 'auth.uid=', '') || '=auth.uid')
                     and (a.cmd in ('SELECT','DELETE') or p.wc in ('', o.e, replace(o.e, 'auth.uid=', '') || '=auth.uid')))
                  or (a.rule = 'all_authenticated' and p.q = 'true' and p.roles = '{authenticated}')))
              then 'OK' else 'MISSING' end
  from expected_access a
  union all
  -- 3. any policy that grants more than expected (another table's rows, or access for anon)
  select '3 extra access', p.t, p.cmd || ' policy "' || p.policyname || '" roles ' || p.roles || ' using ' || coalesce(nullif(p.q, ''), '-'),
         case
           when p.t = 'leaderboard' and p.cmd = 'SELECT' and p.q = 'true' and p.roles = '{authenticated}' then 'OK'
           when p.q = 'true' or p.wc = 'true' then 'REVIEW'
           when exists (select 1 from own_expr o where o.t = p.t and p.q in (o.e, replace(o.e, 'auth.uid=', '') || '=auth.uid')) then 'OK'
           else 'REVIEW' end
  from pol p
  union all
  -- 3b. commands that must NOT be allowed (scores and AI counter are server-written)
  select '3 extra access', x.t, x.cmd || ' must not be allowed to users',
         case when exists (select 1 from pol_by_cmd p where p.t = x.t and p.for_cmd = x.cmd) then 'REVIEW' else 'OK' end
  from (values ('leaderboard','INSERT'), ('leaderboard','UPDATE'), ('ai_usage','INSERT'), ('ai_usage','UPDATE'), ('ai_usage','DELETE')) x(t, cmd)
  union all
  -- 4. function execute rights
  select '4 functions', f.name, 'anon=' || f.anon || ' authenticated=' || f.auth || case when f.definer then ' security definer' else '' end || case when f.trig then ' (trigger function: cannot be called directly)' else '' end,
         case
           when f.name in ('vow_my_stats', 'refresh_my_score', 'vow_ai_hit') then case when f.auth and not f.anon then 'OK' else 'REVIEW' end
           when f.name in ('vow_xp', 'vow_regularity', 'vow_new_member') then case when not f.auth and not f.anon then 'OK' else 'REVIEW' end
           when f.trig then 'INFO'
           when f.definer and (f.auth or f.anon) then 'REVIEW'
           else 'INFO' end
  from (select p.proname as name, p.prosecdef as definer, p.prorettype = 'trigger'::regtype as trig,
               has_function_privilege('anon', p.oid, 'EXECUTE') as anon,
               has_function_privilege('authenticated', p.oid, 'EXECUTE') as auth
        from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public') f
  union all
  select '4 functions', e.name, 'expected function', 'MISSING'
  from (values ('vow_my_stats'), ('refresh_my_score'), ('vow_ai_hit'), ('vow_xp'), ('vow_regularity'), ('vow_new_member')) e(name)
  where not exists (select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname = e.name)
)
select section, object, detail, status from checks
order by case status when 'REVIEW' then 0 when 'MISSING' then 1 when 'INFO' then 2 else 3 end, section, object, detail;
