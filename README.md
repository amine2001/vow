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
1. Crée un compte sur https://console.groq.com → **API Keys** → **Create API Key** (commence par `gsk_`).

### 3. Lancer l'app
- **En local** : dans le dossier `public`, lance `python -m http.server 8000` puis ouvre http://localhost:8000
- **En ligne gratuitement** : glisse le dossier `public` sur https://app.netlify.com/drop (ou Vercel / GitHub Pages).

Au premier lancement : colle l'URL + la clé anon Supabase → crée ton compte → **Paramètres** → colle ta clé Groq → **Tester**.

> Astuce : tu peux aussi écrire l'URL et la clé anon directement dans `CONFIG` dans `public/js/app/config.js`.

## Sécurité
- La clé **anon** Supabase peut être publique : la sécurité RLS garantit que chaque compte ne voit que ses propres données.
- La clé **Groq** est stockée seulement dans ton navigateur (localStorage), jamais dans le code ni la base. Ne l'écris pas dans le code si tu publies le site.

## Limites des plans gratuits
- Supabase Free : un projet est mis en pause après ~7 jours sans activité (il suffit de le relancer depuis le dashboard).
- Groq Free : limites de requêtes par minute / par jour. Si tu les atteins, passe au modèle `llama-3.1-8b-instant` dans Paramètres.
- Si un modèle est retiré par Groq, choisis-en un autre dans Paramètres (liste à jour sur https://console.groq.com/docs/models).
