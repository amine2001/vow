-- =====================================================================
--  VOW v7 — Classement équitable
--  À exécuter UNE fois dans Supabase > SQL Editor (après migration_v6.sql)
--
--  1. Les dates de réalisation sont posées par l'horloge du serveur
--     (impossible de cocher « dans le passé » ou de truquer une date).
--  2. Les XP sont calculés par le serveur, avec des plafonds par jour.
--     Un membre ne peut plus écrire lui-même son score.
--  3. Nouveau classement « Régularité » : % de ses propres engagements tenus.
--
--  Aucune donnée existante n'est supprimée : on ajoute seulement des
--  colonnes, une table et des fonctions.
-- =====================================================================

-- ---------- 1. Dates de réalisation fiables ----------
alter table public.tasks      add column if not exists done_at timestamptz;
alter table public.milestones add column if not exists done_at timestamptz;

-- Rattrapage des anciennes données (une seule fois)
update public.tasks      set done_at = (task_date + time '12:00') at time zone 'UTC' where done and done_at is null;
update public.milestones set done_at = created_at where done and done_at is null;

-- done / done_at : la date vient du serveur
create or replace function public.vow_stamp_done() returns trigger language plpgsql as $$
begin
  if tg_op = 'INSERT' then
    new.done_at := case when new.done then now() else null end;
  elsif new.done is distinct from old.done then
    new.done_at := case when new.done then now() else null end;
  else
    new.done_at := old.done_at;
  end if;
  return new;
end $$;

drop trigger if exists vow_stamp_done on public.tasks;
create trigger vow_stamp_done before insert or update on public.tasks for each row execute function public.vow_stamp_done();
drop trigger if exists vow_stamp_done on public.milestones;
create trigger vow_stamp_done before insert or update on public.milestones for each row execute function public.vow_stamp_done();
drop trigger if exists vow_stamp_done on public.lessons;
create trigger vow_stamp_done before insert or update on public.lessons for each row execute function public.vow_stamp_done();

-- Objectif atteint : completed_at vient du serveur
create or replace function public.vow_stamp_goal() returns trigger language plpgsql as $$
begin
  if tg_op = 'INSERT' then
    new.completed_at := case when new.status = 'done' then now() else null end;
  elsif new.status is distinct from old.status then
    new.completed_at := case when new.status = 'done' then now() else null end;
  else
    new.completed_at := old.completed_at;
  end if;
  return new;
end $$;
drop trigger if exists vow_stamp_goal on public.goals;
create trigger vow_stamp_goal before insert or update on public.goals for each row execute function public.vow_stamp_goal();

-- created_at : toujours l'heure du serveur, jamais modifiable
create or replace function public.vow_stamp_created() returns trigger language plpgsql as $$
begin
  if tg_op = 'INSERT' then new.created_at := now(); else new.created_at := old.created_at; end if;
  return new;
end $$;
drop trigger if exists vow_stamp_created on public.habit_logs;
create trigger vow_stamp_created before insert or update on public.habit_logs for each row execute function public.vow_stamp_created();
drop trigger if exists vow_stamp_created on public.journal_entries;
create trigger vow_stamp_created before insert or update on public.journal_entries for each row execute function public.vow_stamp_created();
drop trigger if exists vow_stamp_created on public.focus_sessions;
create trigger vow_stamp_created before insert or update on public.focus_sessions for each row execute function public.vow_stamp_created();

-- ---------- Envies fortes vaincues (une ligne par envie) ----------
create table if not exists public.urge_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  created_at timestamptz not null default now()
);
create index if not exists idx_urge_user on public.urge_logs(user_id, created_at);
alter table public.urge_logs enable row level security;
drop policy if exists "own_rows" on public.urge_logs;
create policy "own_rows" on public.urge_logs for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
grant select, insert, delete on public.urge_logs to authenticated;
drop trigger if exists vow_stamp_created on public.urge_logs;

-- Rattrapage des envies déjà enregistrées dans les réglages (une seule fois)
insert into public.urge_logs (user_id, created_at)
select p.id, (x.v #>> '{}')::timestamptz
from public.profiles p, jsonb_array_elements(coalesce(p.settings::jsonb -> 'nofap' -> 'ul', '[]'::jsonb)) as x(v)
where not exists (select 1 from public.urge_logs u where u.user_id = p.id)
  and (x.v #>> '{}') ~ '^\d{4}-\d{2}-\d{2}T';

-- À partir de maintenant, l'heure des envies vient du serveur
create trigger vow_stamp_created before insert or update on public.urge_logs for each row execute function public.vow_stamp_created();

-- ---------- 2. Calcul des XP (plafonds par jour) ----------
--  Habitude cochée le jour même (ou le lendemain) : +10, max 5 / jour
--  Tâche terminée (≥ 15 min) le jour prévu (± 1 j)   : +15, max 4 / jour
--  Focus : +1 / min, max 180 min par session, max 120 min / jour
--  Envie forte vaincue : +10, max 3 / jour
--  Journal écrit le jour même (ou le lendemain) : +5, 1 / jour
--  Étape d'objectif : +20, max 2 / jour
--  Leçon terminée : +10, max 3 / jour
--  Total d'une journée plafonné à 250 XP
--  Objectif atteint : +100, 1 par semaine, objectif créé depuis au moins 7 jours
create or replace function public.vow_xp(p_uid uuid, p_tz text, p_from date default null)
returns int language sql stable security definer set search_path = public as $$
  with
  h as (select log_date as d, least(count(*), 5) * 10 as p from habit_logs
        where user_id = p_uid and not coalesce(skipped, false)
          and (created_at at time zone p_tz)::date - log_date between 0 and 1 group by 1),
  t as (select (done_at at time zone p_tz)::date as d, least(count(*), 4) * 15 as p from tasks
        where user_id = p_uid and done and done_at is not null and coalesce(duration, 30) >= 15
          and (done_at at time zone p_tz)::date - task_date between -1 and 1 group by 1),
  f as (select (created_at at time zone p_tz)::date as d, least(sum(least(minutes, 180)), 120) as p from focus_sessions
        where user_id = p_uid group by 1),
  u as (select (created_at at time zone p_tz)::date as d, least(count(*), 3) * 10 as p from urge_logs
        where user_id = p_uid group by 1),
  j as (select entry_date as d, 5 as p from journal_entries
        where user_id = p_uid and (created_at at time zone p_tz)::date - entry_date between 0 and 1 group by 1),
  m as (select (done_at at time zone p_tz)::date as d, least(count(*), 2) * 20 as p from milestones
        where user_id = p_uid and done and done_at is not null group by 1),
  l as (select (done_at at time zone p_tz)::date as d, least(count(*), 3) * 10 as p from lessons
        where user_id = p_uid and done and done_at is not null group by 1),
  days as (select d, least(sum(p), 250) as p
           from (select * from h union all select * from t union all select * from f union all select * from u
                 union all select * from j union all select * from m union all select * from l) x
           where p_from is null or d >= p_from group by d),
  g as (select min((completed_at at time zone p_tz)::date) as d from goals
        where user_id = p_uid and status = 'done' and completed_at is not null and completed_at - created_at >= interval '7 days'
        group by date_trunc('week', completed_at at time zone p_tz))
  select (coalesce((select sum(p) from days), 0) + coalesce((select count(*) * 100 from g where p_from is null or d >= p_from), 0))::int;
$$;

-- ---------- 3. Régularité de la semaine ----------
--  Engagements = habitudes prévues + tâches planifiées, de lundi à aujourd'hui.
--  Aujourd'hui ne compte que ce qui est déjà fait (pas de pénalité en cours de journée).
--  1 jour « sauté » par habitude et par semaine n'est pas compté ; les suivants comptent comme manqués.
create or replace function public.vow_regularity(p_uid uuid, p_tz text, p_from date, p_to date)
returns table(kept int, total int) language sql stable security definer set search_path = public as $$
  with
  ds as (select generate_series(p_from, p_to, interval '1 day')::date as d),
  hs as (select h.id, ds.d from habits h join ds
           on extract(dow from ds.d)::int = any(coalesce(h.days, array[0,1,2,3,4,5,6]))
          and (h.created_at at time zone p_tz)::date <= ds.d
         where h.user_id = p_uid and not coalesce(h.archived, false)),
  hl as (select hs.id, hs.d, coalesce(l.skipped, false) as skipped, l.id is not null as logged,
                (l.id is not null and not coalesce(l.skipped, false) and (l.created_at at time zone p_tz)::date - hs.d between 0 and 1) as ok
         from hs left join habit_logs l on l.habit_id = hs.id and l.log_date = hs.d),
  hr as (select *, row_number() over (partition by id, skipped order by d) as rn from hl),
  hk as (select count(*) filter (where ok) as kept,
                count(*) filter (where not (skipped and rn = 1) and (d < p_to or ok)) as total from hr),
  tk as (select count(*) filter (where done and done_at is not null and (done_at at time zone p_tz)::date - task_date between -1 and 1) as kept,
                count(*) filter (where task_date < p_to or done) as total
         from tasks where user_id = p_uid and task_date between p_from and p_to)
  select (hk.kept + tk.kept)::int, (hk.total + tk.total)::int from hk, tk;
$$;

-- ---------- Classement ----------
alter table public.leaderboard add column if not exists kept int not null default 0;
alter table public.leaderboard add column if not exists commitments int not null default 0;
alter table public.leaderboard add column if not exists regularity int;

-- Seul le serveur écrit les scores. Chaque membre peut seulement lire, et supprimer sa ligne (Quitter).
drop policy if exists "lb_insert" on public.leaderboard;
drop policy if exists "lb_update" on public.leaderboard;
revoke insert, update on public.leaderboard from authenticated;
grant select, delete on public.leaderboard to authenticated;

-- Mes stats (lecture seule, pour afficher mon rang sans rejoindre le classement)
create or replace function public.vow_my_stats(p_tz text default 'UTC')
returns json language plpgsql stable security definer set search_path = public as $$
declare uid uuid := auth.uid(); tz text; today date; mon date; k int; t int;
begin
  if uid is null then raise exception 'not signed in'; end if;
  tz := case when exists (select 1 from pg_timezone_names where name = p_tz) then p_tz else 'UTC' end;
  today := (now() at time zone tz)::date; mon := today - (extract(isodow from today)::int - 1);
  select r.kept, r.total into k, t from vow_regularity(uid, tz, mon, today) r;
  return json_build_object('xp', vow_xp(uid, tz, null), 'week_xp', vow_xp(uid, tz, mon), 'week_start', mon, 'kept', k, 'commitments', t,
                           'regularity', case when t >= 5 then round(100.0 * k / t)::int end);
end $$;

-- Rejoindre / mettre à jour ma ligne du classement
create or replace function public.refresh_my_score(p_tz text default 'UTC', p_name text default null)
returns public.leaderboard language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid(); s json; nm text; r public.leaderboard;
begin
  if uid is null then raise exception 'not signed in'; end if;
  s := vow_my_stats(p_tz);
  nm := left(trim(coalesce(nullif(trim(p_name), ''), (select display_name from profiles where id = uid), 'Membre')), 40);
  if nm = '' then nm := 'Membre'; end if;
  insert into leaderboard (user_id, display_name, level, xp, week_start, week_xp, kept, commitments, regularity, updated_at)
  values (uid, nm, 1, (s->>'xp')::int, (s->>'week_start')::date, (s->>'week_xp')::int, (s->>'kept')::int, (s->>'commitments')::int, (s->>'regularity')::int, now())
  on conflict (user_id) do update set display_name = excluded.display_name, xp = excluded.xp, week_start = excluded.week_start,
    week_xp = excluded.week_xp, kept = excluded.kept, commitments = excluded.commitments, regularity = excluded.regularity, updated_at = now()
  returning * into r;
  return r;
end $$;

-- Les fonctions internes ne sont pas appelables directement
revoke execute on function public.vow_xp(uuid, text, date) from public, anon, authenticated;
revoke execute on function public.vow_regularity(uuid, text, date, date) from public, anon, authenticated;
revoke execute on function public.vow_my_stats(text) from public, anon;
revoke execute on function public.refresh_my_score(text, text) from public, anon;
grant execute on function public.vow_my_stats(text) to authenticated;
grant execute on function public.refresh_my_score(text, text) to authenticated;

notify pgrst, 'reload schema';
