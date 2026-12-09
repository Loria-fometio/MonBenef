# MonBenef — Ton bénéfice, en un clin d'œil

Application mobile-first de gestion financière pour petits commerçants (MVP).
Stack : Next.js 14 (App Router) · TypeScript · Tailwind CSS · Lucide · Supabase (Auth + PostgreSQL + RLS) · Vercel.

## Fonctionnalités du MVP

- Inscription / connexion par **numéro camerounais (+237)** ou **email**, mot de passe ≥ 6 caractères, session 7 jours
- **Vente en 2 clics** : bouton « + » → montant → Enregistrer (toast « ✅ Vente de 2 500 FCFA enregistrée »)
- **Dépense** avec catégorie (matières premières, transport, emballage, équipement, autre)
- **Tableau de bord** : Bénéfice net, Ventes, Dépenses, taux de marge · Aujourd'hui / Semaine (lun-dim) / Mois
- **Graphique** du bénéfice par jour (7 ou 30 derniers jours), meilleur jour mis en avant
- **Historique** : filtres type + période (ou dates), total filtré, 20 par page, suppression avec confirmation
- **Budget** jour / semaine / mois : barre verte → orange à 80 % → rouge à 100 %, alerte après chaque dépense
- **Profil** : nom, téléphone/email, déconnexion
- **Conseils budget par IA** (écran « Mes conseils ») : Claude analyse les montants des 30 derniers jours
  et donne 3-4 conseils concrets. Sans clé API (ou en mode démo), des conseils automatiques sont calculés par règles.
- Fuseau **Africa/Douala**, montants « 23 000 FCFA » sans décimales, interface 100 % en français

## Démarrer en local

```bash
npm install
npm run dev          # http://localhost:3000
```

Sans fichier `.env.local`, l'appli démarre en **mode démo** (données stockées dans le navigateur,
bouton « Voir une démo » avec des données d'exemple). Pratique pour tester l'interface.

## Brancher Supabase (mode réel)

1. Crée un projet sur https://supabase.com (gratuit).
2. **SQL Editor** → colle le contenu de `supabase/schema.sql` → **Run**
   (tables `profiles`, `categories`, `transactions`, `budgets`, RLS, fonction `get_dashboard_summary`).
3. **Authentication → Sign In / Providers → Email** : laisse Email activé et **désactive « Confirm email »**.
   Raison : la connexion par téléphone utilise numéro + mot de passe sans SMS ; le numéro est enregistré
   dans Supabase Auth sous la forme `237690123456@tel.monbenef.app` (adresse technique, jamais utilisée pour écrire).
4. Copie `.env.example` en `.env.local` et renseigne `NEXT_PUBLIC_SUPABASE_URL` et
   `NEXT_PUBLIC_SUPABASE_ANON_KEY` (Project Settings → API).
5. `npm run dev` : le bandeau « Mode démo » disparaît, les données vont dans Supabase.

## Déployer sur Vercel

1. Pousse ce dossier sur un dépôt GitHub.
2. Sur https://vercel.com → **Add New Project** → importe le dépôt (framework détecté : Next.js).
3. Ajoute les 2 variables d'environnement `NEXT_PUBLIC_SUPABASE_URL` et `NEXT_PUBLIC_SUPABASE_ANON_KEY`.
4. **Deploy**. HTTPS est fourni automatiquement.

## Activer les conseils IA

1. Crée une clé sur https://platform.claude.com → **API Keys** (ajoute un moyen de paiement ou des crédits).
2. Ajoute `ANTHROPIC_API_KEY` dans `.env.local` (local) et dans les variables d'environnement Vercel.
   Ne la préfixe **jamais** par `NEXT_PUBLIC_` : elle doit rester côté serveur.
3. Optionnel : `CLAUDE_MODEL` pour choisir le modèle (défaut `claude-opus-5-5`).

Fonctionnement : l'écran calcule les statistiques dans le navigateur, puis appelle `POST /api/advice`
avec le jeton de session Supabase. La route vérifie la session, valide les chiffres (zod) et appelle Claude
avec une sortie structurée (résumé + conseils). Seuls des montants agrégés partent vers l'IA : ni nom,
ni numéro, ni description de transaction. En cas d'erreur, l'appli affiche les conseils automatiques.

Coût indicatif par demande de conseils (~1 000 tokens en entrée, ~1 500 en sortie) :
Opus 5.5 ≈ 0,035 $ (~20 FCFA), Sonnet 5.5 ≈ 0,017 $ (~10 FCFA), Haiku 5.5 ≈ 0,001 $ (< 1 FCFA).
Pour la production, pense à limiter le nombre de demandes par utilisatrice et par jour.

## Structure

```
src/app/                 pages (login, register, et (app)/dashboard, add, history, budget, profile)
src/components/          BottomNav, DashboardCards, TransactionForm, TransactionList, BenefitChart,
                         BudgetProgress, CategoryPicker, PeriodSelector, ConfirmDialog, Providers (session + toasts)
src/lib/supabase.ts      client Supabase (navigateur, cookie de session)
src/lib/supabase-store.ts  accès aux données Supabase (insert/select/delete/upsert/rpc)
src/lib/demo-store.ts    même interface en mode démo (localStorage)
src/lib/auth.ts          téléphone/email → identifiant Supabase, messages d'erreur en français
src/lib/utils.ts         format FCFA, périodes Africa/Douala, calculs (bénéfice, marge, budget)
supabase/schema.sql      schéma SQL complet + RLS
preview/                 build de l'aperçu autonome en un fichier (node preview/build.mjs après npm run build)
```

## Écarts volontaires par rapport au document de conception

- `get_dashboard_summary(p_start, p_end)` utilise `auth.uid()` au lieu d'un paramètre `p_user_id`
  (sinon n'importe quel utilisateur connecté pourrait lire les totaux d'un autre) et prend des `timestamptz`
  pour respecter les journées de Douala.
- Montants en `numeric(12,0)` (pas de centimes en FCFA) et catégorie obligatoire pour les dépenses, vérifiée en base.
- La table `users` du cahier des charges s'appelle `profiles` (convention Supabase), remplie automatiquement à l'inscription.
