# MonBenef — Ton bénéfice, en un clin d'œil

Application mobile-first de gestion financière pour petits commerçants (MVP).
Stack : Next.js 14 (App Router) · TypeScript · Tailwind CSS · Lucide · Supabase (Auth + PostgreSQL + RLS) · Vercel.

## Fonctionnalités du MVP

- Inscription / connexion par **numéro camerounais (+237)** ou **email**, mot de passe ≥ 6 caractères, session 7 jours
- **Types d'opération** : vente, dépense, et derrière « Autre » : vente à crédit, remboursement client, achat de stock,
  pris pour la maison, apport, tontine/épargne, tontine reçue, prêt reçu, remboursement de prêt, perte, transfert
  entre poches. Chaque type a sa règle (bénéfice / caisse) dans `src/lib/ops.ts`.
- **Carnet de crédit** (« On me doit ») : clients, dettes, remboursements partiels, rappel WhatsApp prérempli
- **Caisse par poche** : espèces, MTN MoMo, Orange Money, transferts, et **clôture de journée** (compter la caisse,
  enregistrer l'écart comme ventes non notées ou comme manque)
- **Date libre** (aujourd'hui, hier, autre date) et **modification** d'une opération
- **Hors-ligne** : sans réseau, l'appli s'ouvre (service worker, en production) et on continue à noter.
  Les opérations attendent sur le téléphone (bandeau « N opérations en attente d'envoi ») et partent
  dans l'ordre au retour du réseau. Il faut avoir ouvert l'appli une fois avec du réseau. Les budgets
  ne se modifient qu'en ligne. Code : `src/lib/offline.ts`, `public/sw.js`, `public/manifest.json`
  (l'appli peut aussi être « ajoutée à l'écran d'accueil »).
- **Vente en 2 clics** : bouton Vente → montant → Enregistrer (message « C'est noté : Vente de 2 500 FCFA »)
- **Dépense** répartie sur une ou plusieurs catégories (matières premières, transport, emballage, loyer, ticket, salaire, etc.)
- **Tableau de bord** : Bénéfice net, Ventes, Dépenses, taux de marge · Aujourd'hui / Semaine (lun-dim) / Mois
- **Graphique** du bénéfice par jour (7 ou 30 derniers jours), meilleur jour mis en avant
- **Historique** : filtres type + période (ou dates), total filtré, 20 par page, suppression avec confirmation
- **Budget** jour / semaine / mois : barre verte → orange à 80 % → rouge à 100 %, alerte après chaque dépense
- **Profil** : nom, téléphone/email, déconnexion
- **Conseils budget par IA** (écran « Mes conseils ») : Claude analyse les montants des 30 derniers jours
  et donne 3-4 conseils concrets. Sans clé API (ou en mode démo), des conseils automatiques sont calculés par règles.
- **Français et anglais** : sélecteur FR / EN sur l'accueil, la connexion et le profil (choix gardé sur l'appareil,
  langue du téléphone par défaut). Les conseils IA répondent dans la langue choisie. Traductions dans
  `src/i18n/en.ts` : la phrase française sert de clé, une phrase non traduite s'affiche en français.
- **Page d'accueil** de présentation (`/`), connexion et inscription en deux colonnes sur ordinateur
- **Catégorie « Autre »** : une précision est obligatoire (ex : « Réparation balance ») et s'affiche dans l'historique
- Icônes Lucide (aucun emoji dans l'interface), fuseau **Africa/Douala**, montants « 23 000 FCFA » sans décimales, interface 100 % en français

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
   (tables `profiles`, `categories`, `customers`, `transactions`, `budgets`, avec RLS).
3. **Authentication → Sign In / Providers → Email** : laisse Email activé et **désactive « Confirm email »**.
   Raison : la connexion par téléphone utilise numéro + mot de passe sans SMS ; le numéro est enregistré
   dans Supabase Auth sous la forme `237690123456@tel.monbenef.app` (adresse technique, jamais utilisée pour écrire).
4. Copie `.env.example` en `.env.local` et renseigne `NEXT_PUBLIC_SUPABASE_URL` et
   `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` (`sb_publishable_...`, bouton « Connect » du projet).
   L'ancien nom `NEXT_PUBLIC_SUPABASE_ANON_KEY` (clé anon) marche aussi. N'utilise jamais la clé
   `sb_secret_...` / service_role dans l'appli.
5. `npm run dev` : le bandeau « Mode démo » disparaît, les données vont dans Supabase.

## Déployer sur Vercel

1. Pousse ce dossier sur un dépôt GitHub.
2. Sur https://vercel.com → **Add New Project** → importe le dépôt (framework détecté : Next.js).
3. Ajoute les 2 variables d'environnement `NEXT_PUBLIC_SUPABASE_URL` et `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`
   (ou `NEXT_PUBLIC_SUPABASE_ANON_KEY`).
4. **Deploy**. HTTPS est fourni automatiquement.

## Activer les conseils IA

Deux fournisseurs au choix, réglés par variables d'environnement (`.env.local` en local, Vercel en production).
Ne préfixe **jamais** ces clés par `NEXT_PUBLIC_` : elles doivent rester côté serveur.
Sans clé, ou si l'IA ne répond pas, l'appli affiche des conseils automatiques calculés par règles.

**Option A : Claude (par défaut, `AI_PROVIDER=anthropic`)**
1. Crée une clé sur https://platform.claude.com → **API Keys** (paiement à l'usage, indépendant d'un abonnement Claude Pro).
2. Ajoute `ANTHROPIC_API_KEY`. Optionnel : `CLAUDE_MODEL` (défaut `claude-opus-5-5`).

**Option B : OpenRouter, modèles gratuits (`AI_PROVIDER=openrouter`)**
1. Crée un compte sur https://openrouter.ai puis une clé dans **Keys**.
2. Ajoute `AI_PROVIDER=openrouter` et `OPENROUTER_API_KEY`.
3. Optionnel : `OPENROUTER_MODEL` (défaut `openrouter/free`, qui choisit un modèle gratuit disponible ;
   tu peux aussi mettre un id précis finissant par `:free`, voir https://openrouter.ai/collections/free-models).
4. À savoir : les modèles gratuits ont des limites de requêtes basses (quelques dizaines par minute et un
   plafond par jour, plus élevé si tu as déjà acheté des crédits), leur disponibilité varie, et la qualité
   des conseils en français est moins régulière. Certains fournisseurs gratuits peuvent conserver les requêtes :
   vérifie les réglages de confidentialité de ton compte OpenRouter. Seuls des montants agrégés sont envoyés.

Fonctionnement : l'écran calcule les statistiques dans le navigateur, puis appelle `POST /api/advice`
avec le jeton de session Supabase. La route vérifie la session, valide les chiffres (zod), appelle le
fournisseur choisi avec un format JSON imposé, puis revalide la réponse. Seuls des montants agrégés partent
vers l'IA : ni nom, ni numéro, ni description de transaction.

Coût indicatif avec Claude par demande (~1 000 tokens en entrée, ~1 500 en sortie) :
Opus 5.5 ≈ 0,035 $ (~20 FCFA), Sonnet 5.5 ≈ 0,017 $ (~10 FCFA), Haiku 5.5 ≈ 0,001 $ (< 1 FCFA).
Avec OpenRouter `:free` : 0 $, dans la limite des quotas gratuits.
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
