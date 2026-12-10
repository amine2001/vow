-- =====================================================================
--  VOW v8 — Inscription détaillée + onboarding
--  À exécuter UNE fois dans Supabase > SQL Editor (après migration_v7.sql)
--
--  member_info : identité saisie à l'inscription (prénom, nom, pays, naissance, genre)
--  onboarding  : réponses au questionnaire d'accueil
--
--  Aucune donnée existante n'est supprimée : on ajoute seulement deux tables,
--  une fonction et un déclencheur.
-- =====================================================================

-- ---------- 1. Identité ----------
create table if not exists public.member_info (
  user_id     uuid primary key default auth.uid() references auth.users on delete cascade,
  first_name  text not null check (char_length(trim(first_name)) between 1 and 40),
  last_name   text check (char_length(last_name) <= 60),
  country     text check (country ~ '^[A-Z]{2}$'),            -- code ISO, ex. MA, FR
  birth_date  date check (birth_date >= date '1900-01-01'),
  gender      text check (gender in ('homme', 'femme', 'autre', 'na')),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

-- ---------- 2. Questionnaire d'accueil ----------
create table if not exists public.onboarding (
  user_id          uuid primary key default auth.uid() references auth.users on delete cascade,
  focus_areas      text[] not null default '{}',              -- sport, etudes, travail, sommeil, argent, discipline, mental, lecture
  main_obstacle    text check (char_length(main_obstacle) <= 40),
  discipline_level smallint check (discipline_level between 1 and 5),
  wake_time        time,
  sleep_time       time,
  main_goal        text check (char_length(main_goal) <= 200),
  heard_from       text check (char_length(heard_from) <= 40),
  skipped          boolean not null default false,
  completed_at     timestamptz not null default now()
);

-- ---------- Sécurité : chacun ne voit et ne modifie que sa ligne ----------
alter table public.member_info enable row level security;
alter table public.onboarding  enable row level security;
drop policy if exists "own_rows" on public.member_info;
create policy "own_rows" on public.member_info for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
drop policy if exists "own_rows" on public.onboarding;
create policy "own_rows" on public.onboarding for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
grant select, insert, update on public.member_info to authenticated;
grant select, insert, update on public.onboarding  to authenticated;

-- ---------- 3. Copie automatique des infos saisies à l'inscription ----------
--  Les champs du formulaire sont envoyés avec le compte (user metadata).
--  Ce déclencheur les range dans member_info dès la création du compte,
--  même si la personne ne valide pas son code tout de suite.
--  En cas de donnée invalide, il ne bloque jamais l'inscription.
create or replace function public.vow_new_member() returns trigger
language plpgsql security definer set search_path = public as $$
declare m jsonb := coalesce(new.raw_user_meta_data, '{}'::jsonb);
begin
  if nullif(trim(m->>'first_name'), '') is not null then
    begin
      insert into public.member_info (user_id, first_name, last_name, country, birth_date, gender)
      values (new.id, left(trim(m->>'first_name'), 40), nullif(left(trim(m->>'last_name'), 60), ''),
              nullif(upper(m->>'country'), ''), nullif(m->>'birth_date', '')::date, nullif(m->>'gender', ''))
      on conflict (user_id) do nothing;
    exception when others then null;
    end;
  end if;
  return new;
end $$;
revoke execute on function public.vow_new_member() from public, anon, authenticated;

drop trigger if exists vow_new_member on auth.users;
create trigger vow_new_member after insert on auth.users for each row execute function public.vow_new_member();

notify pgrst, 'reload schema';

-- ---------- Pour consulter les données (SQL Editor, en tant qu'admin) ----------
-- select u.email, i.first_name, i.last_name, i.country, i.birth_date,
--        date_part('year', age(i.birth_date)) as age, i.gender,
--        o.focus_areas, o.main_obstacle, o.discipline_level, o.wake_time, o.sleep_time,
--        o.main_goal, o.heard_from, o.skipped, u.created_at, u.email_confirmed_at
-- from auth.users u
-- left join public.member_info i on i.user_id = u.id
-- left join public.onboarding  o on o.user_id = u.id
-- order by u.created_at desc;
