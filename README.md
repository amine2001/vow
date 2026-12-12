# Ascend — App de développement personnel (100 % gratuite)

Supabase (base de données + comptes) + Groq (IA) + un site statique sans build.

## Structure
Seul le dossier `public/` est mis en ligne (Render → Publish Directory = `public`). Les migrations SQL, l'extension et les outils restent hors ligne. Les chemins ci-dessous sont dans `public/`.

- `index.html` : landing page (lien principal), `css/landing.css`, `js/landing.js`
- `app.html` : l'application, `css/app.css`
- `js/app/` : le code de l'app, chargé dans l'ordre par `app.html` (config, icônes, utils, supabase, auth, onboarding, progression, shell, coach…)
- `js/app/views/` : un fichier par page (today, planning, stats, goals, habits, journal, learn, money, focus, settings)

Les scripts sont des `<script>` classiques qui partagent la même portée globale : garde l'ordre de `app.html` si tu ajoutes un fichier.

## Fonctionnalités
- **Tableau de bord** : niveau & XP, objectifs actifs, meilleure série, minutes de focus, humeur moyenne, graphiques sur 30 jours, carte de constance sur 12 semaines (style GitHub), roue de la vie (radar), échéances, succès débloqués
- **Objectifs SMART** : catégorie, priorité, date cible, « pourquoi », étapes cochables, progression calculée automatiquement, pause / atteint, **découpage en étapes par l'IA**
- **Habitudes** : check-in quotidien, séries 🔥, record, vue 7 jours cliquable, graphique 30 jours, archivage
- **Journal** : humeur, énergie, gratitude, réflexion + **analyse IA des 14 derniers jours**
- **Focus (Pomodoro)** : 25/5, 50/10, 90/15, sessions enregistrées, notifications, graphique hebdo
- **Coach IA (agent)** : connaît toutes tes données et peut **créer des objectifs, ajouter des étapes, créer et cocher des habitudes, remplir ton journal** ; revue hebdo, plan du jour, plan de rattrapage ; nom et style du coach réglables
- Gamification (XP, niveaux, badges), mode clair / sombre, export JSON, compatible mobile

## Installation (10 minutes)

### 1. Supabase
1. Crée un compte sur https://supabase.com → **New project** (plan Free).
2. Menu **SQL Editor** → **New query** → colle tout le contenu de `supabase_schema.sql` → **Run**.
3. **Project Settings → API** : copie la **Project URL** et la clé **anon public**.
4. (Optionnel, pour aller plus vite) **Authentication → Sign In / Providers → Email** : désactive « Confirm email » pour te connecter sans valider l'email.

### 2. Groq
1. Crée une clé sur https://console.groq.com → **API Keys** (commence par `gsk_`). Une seule clé sert à tous les membres.
2. Exécute `migration_v9.sql` dans Supabase → SQL Editor.
3. Supabase → **Edge Functions** → **Secrets** : ajoute `GROQ_API_KEY` = ta clé (optionnel : `COACH_DAILY_LIMIT`, 150 par défaut).
4. Déploie la fonction : `supabase functions deploy coach --no-verify-jwt --project-ref ieuniombabjkoinwhroj`

### 3. Lancer l'app
- **En local** : dans le dossier `public`, lance `python -m http.server 8000` puis ouvre http://localhost:8000
- **En ligne gratuitement** : glisse le dossier `public` sur https://app.netlify.com/drop (ou Vercel / GitHub Pages).

Au premier lancement : crée ton compte, le coach marche directement (aucune clé à saisir).

> Astuce : tu peux aussi écrire l'URL et la clé anon directement dans `CONFIG` dans `public/js/app/config.js`.

## Sécurité
- La clé **anon** Supabase peut être publique : la sécurité RLS garantit que chaque compte ne voit que ses propres données.
- La clé **Groq** n'est jamais dans le navigateur ni dans le code : elle est dans le secret `GROQ_API_KEY` de la fonction Edge `coach` (`supabase/functions/coach`), qui vérifie le membre connecté et limite ses appels par jour (table `ai_usage`).

## Limites des plans gratuits
- Supabase Free : un projet est mis en pause après ~7 jours sans activité (il suffit de le relancer depuis le dashboard).
- Groq : une seule clé pour tous, donc une seule limite par minute / par jour. Au-delà, passe au plan payant Groq.
- Si un modèle est retiré par Groq, l'app bascule seule sur un autre modèle disponible.
