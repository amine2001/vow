-- =====================================================================
--  VOW v6 — Classement entre les membres
--  À exécuter UNE fois dans Supabase > SQL Editor
--  Ne partage que : nom affiché, niveau, XP total et XP de la semaine.
--  Rien sur la discipline, l'argent, le journal ou les objectifs.
--  Un membre n'apparaît que s'il a cliqué « Rejoindre le classement ».
-- =====================================================================

create table if not exists public.leaderboard (
  user_id uuid primary key default auth.uid() references auth.users on delete cascade,
  display_name text not null check (char_length(display_name) between 1 and 40),
  level int not null default 1 check (level >= 1),
  xp int not null default 0 check (xp >= 0),
  week_start date not null default current_date,
  week_xp int not null default 0 check (week_xp >= 0),
  updated_at timestamptz not null default now()
);

alter table public.leaderboard enable row level security;

-- Droits d'accès pour les membres connectés (obligatoire sur ce projet)
grant usage on schema public to authenticated;
grant select, insert, update, delete on public.leaderboard to authenticated;

-- Tous les membres connectés voient le classement
drop policy if exists "lb_read" on public.leaderboard;
create policy "lb_read" on public.leaderboard for select to authenticated using (true);

-- Chacun ne peut écrire / supprimer que sa propre ligne
drop policy if exists "lb_insert" on public.leaderboard;
create policy "lb_insert" on public.leaderboard for insert to authenticated with check (auth.uid() = user_id);
drop policy if exists "lb_update" on public.leaderboard;
create policy "lb_update" on public.leaderboard for update to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);
drop policy if exists "lb_delete" on public.leaderboard;
create policy "lb_delete" on public.leaderboard for delete to authenticated using (auth.uid() = user_id);

-- Recharge le cache de l'API pour voir la table tout de suite
notify pgrst, 'reload schema';
