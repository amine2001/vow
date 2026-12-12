-- =====================================================================
--  VOW v9 — Coach IA avec une seule clé Groq (côté serveur)
--  À exécuter UNE fois dans Supabase > SQL Editor (après migration_v8.sql)
--
--  La clé Groq vit dans le secret GROQ_API_KEY de la fonction Edge « coach ».
--  Cette table compte les appels de chaque membre par jour, pour qu'un seul
--  compte ne puisse pas vider le quota commun.
--
--  Aucune donnée existante n'est supprimée : on ajoute une table et une fonction.
-- =====================================================================

create table if not exists public.ai_usage (
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  day     date not null,
  calls   int  not null default 0,
  primary key (user_id, day)
);

alter table public.ai_usage enable row level security;
drop policy if exists "own_read" on public.ai_usage;
create policy "own_read" on public.ai_usage for select to authenticated using (auth.uid() = user_id);
-- Lecture seule pour le membre : seul vow_ai_hit() écrit dans la table.
grant select on public.ai_usage to authenticated;

-- Compte un appel pour le membre connecté et renvoie le total du jour (UTC).
create or replace function public.vow_ai_hit() returns int
language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid(); n int;
begin
  if uid is null then raise exception 'not signed in'; end if;
  insert into ai_usage (user_id, day, calls) values (uid, (now() at time zone 'utc')::date, 1)
  on conflict (user_id, day) do update set calls = ai_usage.calls + 1
  returning calls into n;
  return n;
end $$;

revoke execute on function public.vow_ai_hit() from public, anon;
grant execute on function public.vow_ai_hit() to authenticated;
