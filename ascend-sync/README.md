# Ascend Sync — extension Chrome

Importe un cours Coursera dans Ascend (modules, vidéos, lectures, quiz, durées) et coche automatiquement ce que tu as déjà terminé sur Coursera.

## 1. Mettre à jour la base (une seule fois)
Supabase → **SQL Editor** → **New query** → colle le contenu de `../migration_v4.sql` → **Run**.

## 2. Installer l'extension
1. Ouvre Chrome et va sur `chrome://extensions`
2. Active **Mode développeur** (en haut à droite)
3. Clique **Charger l'extension non empaquetée** et choisis le dossier `ascend-sync`
4. Épingle l'extension (icône puzzle → punaise à côté d'« Ascend Sync »)

## 3. Utiliser
1. Clique sur l'icône **Ascend Sync** et connecte-toi avec ton compte Ascend (même e-mail / mot de passe).
2. Ouvre un cours Coursera (`coursera.org/learn/...`), connecté à ton compte Coursera.
3. Clique sur l'icône : le cours est détecté (modules, éléments, durée).
4. Choisis la certification dans Ascend (ou **+ Nouvelle certification…**) → **Synchroniser avec Ascend**.

Ensuite, le bouton flottant **Sync Ascend** (en bas à droite sur Coursera) resynchronise en un clic.

## Comment ça marche
- Le programme est lu via les données Coursera de ta session (repli : lecture du texte de la page).
- Chaque élément garde son identifiant Coursera : synchroniser plusieurs fois ne crée **jamais de doublons**.
- Les éléments **terminés** visibles sur la page sont cochés dans Ascend. Rien n'est jamais décoché.
  Astuce : ouvre la page d'un module (« Semaine 1 », « Module 2 »…) avant de synchroniser, c'est là que Coursera affiche les coches.
- Les cours déjà importés par copier-coller sont reconnus et reliés (pas de doublon).

## Sécurité
L'extension utilise uniquement la clé publique de ta base et ta propre session : elle ne voit que tes données (RLS).
Elle n'envoie rien ailleurs que vers Coursera (lecture) et ta base Supabase.
