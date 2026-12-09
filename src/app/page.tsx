"use client";

import { useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  BookUser,
  CheckCircle2,
  CloudOff,
  Lightbulb,
  ShieldCheck,
  Sparkles,
  Store,
  TrendingDown,
  TrendingUp,
  WalletCards,
  Zap,
  CalendarCheck,
} from "lucide-react";
import { t } from "@/i18n";
import { Logo } from "@/components/Logo";
import { LangSwitch } from "@/components/LangSwitch";
import { useAuth } from "@/components/Providers";

/** Page d'accueil publique : présentation de MonBenef. Une utilisatrice connectée va directement au tableau de bord. */
export default function Home() {
  const { profile } = useAuth();
  const router = useRouter();
  useEffect(() => {
    if (profile) router.replace("/dashboard");
  }, [profile, router]);

  const features = [
    { icon: Zap, title: t("Une vente en 2 gestes"), text: t("Tape le montant, c'est noté. Ton bénéfice du jour se met à jour tout seul.") },
    { icon: BookUser, title: t("Carnet de crédit"), text: t("Qui te doit combien, depuis quand. Un rappel WhatsApp prêt à envoyer.") },
    { icon: WalletCards, title: t("Espèces, MoMo, Orange Money"), text: t("Chaque franc dans la bonne poche, et les transferts entre elles.") },
    { icon: CalendarCheck, title: t("Fin de journée"), text: t("Compte ta caisse le soir : l'appli trouve l'écart et l'enregistre.") },
    { icon: CloudOff, title: t("Marche sans internet"), text: t("Note tes ventes même sans réseau. Tout part dès que la connexion revient.") },
    { icon: Lightbulb, title: t("Conseils personnalisés"), text: t("Des conseils simples, basés sur tes vrais chiffres, pour garder plus d'argent.") },
  ];

  const steps = [
    { title: t("Crée ton compte"), text: t("Avec ton numéro de téléphone, en moins d'une minute. Pas de SMS, pas de papier.") },
    { title: t("Note au fil de la journée"), text: t("Ventes, dépenses, crédits, argent pris pour la maison : un bouton pour chaque cas.") },
    { title: t("Regarde ton bénéfice"), text: t("Aujourd'hui, cette semaine, ce mois. Tu sais enfin ce que ton commerce te rapporte.") },
  ];

  const trades = [t("Beignets et bouillie"), t("Plantains et braise"), t("Petite boutique"), t("Restaurant, tourne-dos"), t("Couture, coiffure"), t("Vente de vivres")];

  return (
    <div className="min-h-screen bg-white text-ink">
      {/* ---- Barre du haut ---- */}
      <header className="sticky top-0 z-30 border-b border-line/70 bg-white/90 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-3 px-4 sm:px-6">
          <Logo />
          <nav className="flex items-center gap-2 sm:gap-3">
            <LangSwitch className="hidden sm:inline-flex" />
            <Link href="/login" className="hidden rounded-btn px-3 py-2 text-base font-semibold text-ink hover:bg-app sm:inline-block">
              {t("Me connecter")}
            </Link>
            <Link href="/register" className="btn-primary h-10 px-4 text-sm sm:text-base">
              {t("Commencer")}
            </Link>
          </nav>
        </div>
      </header>

      {/* ---- Héros ---- */}
      <section className="relative overflow-hidden bg-gradient-to-b from-primary-light/60 via-white to-white">
        <div className="pointer-events-none absolute -right-32 -top-32 h-96 w-96 rounded-full bg-primary/10 blur-3xl" aria-hidden />
        <div className="mx-auto grid max-w-6xl items-center gap-12 px-4 pb-16 pt-12 sm:px-6 lg:grid-cols-2 lg:pb-24 lg:pt-20">
          <div>
            <p className="inline-flex items-center gap-2 rounded-full border border-primary/20 bg-white px-3 py-1 text-sm font-semibold text-primary-text">
              <Store size={16} /> {t("Pour les petits commerçants du Cameroun")}
            </p>
            <h1 className="mt-5 text-4xl font-bold tracking-tight sm:text-5xl lg:text-6xl">
              {t("Ton bénéfice,")} <span className="text-primary-dark">{t("en un clin d'œil.")}</span>
            </h1>
            <p className="mt-5 max-w-xl text-lg text-ink-muted sm:text-xl">
              {t("MonBenef remplace le cahier : note tes ventes et tes dépenses en quelques secondes et sache chaque soir combien tu as vraiment gagné.")}
            </p>
            <div className="mt-8 flex flex-col gap-3 sm:flex-row">
              <Link href="/register" className="btn-primary h-14 whitespace-nowrap px-7 text-lg shadow-lg shadow-primary/25">
                {t("Créer mon compte gratuit")} <ArrowRight size={20} />
              </Link>
              <Link href="/login" className="btn h-14 whitespace-nowrap border border-line bg-white px-7 text-lg text-ink hover:bg-app">
                {t("J'ai déjà un compte")}
              </Link>
            </div>
            <ul className="mt-8 flex flex-wrap gap-x-6 gap-y-2 text-base text-ink-muted">
              {[t("Gratuit"), t("En FCFA"), t("Marche sans internet"), t("Français et anglais")].map((x) => (
                <li key={x} className="flex items-center gap-1.5">
                  <CheckCircle2 size={18} className="text-primary" /> {x}
                </li>
              ))}
            </ul>
            <LangSwitch className="mt-6 sm:hidden" />
          </div>

          <PhoneMockup />
        </div>
      </section>

      {/* ---- Fonctionnalités ---- */}
      <section className="border-t border-line/60 bg-app py-16 lg:py-24">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <div className="max-w-2xl">
            <p className="text-sm font-semibold uppercase tracking-wider text-primary-dark">{t("Fonctionnalités")}</p>
            <h2 className="mt-2 text-3xl font-bold tracking-tight sm:text-4xl">{t("Pensée pour la vraie journée d'un commerçant")}</h2>
            <p className="mt-4 text-lg text-ink-muted">{t("Crédit aux clients, tontine, argent pris pour la maison, MoMo : MonBenef connaît ces situations et calcule juste.")}</p>
          </div>
          <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {features.map(({ icon: Icon, title, text }) => (
              <div key={title} className="rounded-card border border-line/70 bg-white p-6 shadow-sm transition-shadow hover:shadow-md">
                <span className="flex h-11 w-11 items-center justify-center rounded-btn bg-primary-light text-primary-dark">
                  <Icon size={22} />
                </span>
                <h3 className="mt-4 text-lg font-semibold">{title}</h3>
                <p className="mt-1.5 text-base text-ink-muted">{text}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ---- Comment ça marche ---- */}
      <section className="py-16 lg:py-24">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <p className="text-sm font-semibold uppercase tracking-wider text-primary-dark">{t("Comment ça marche")}</p>
          <h2 className="mt-2 text-3xl font-bold tracking-tight sm:text-4xl">{t("Trois étapes, aucune formation")}</h2>
          <ol className="mt-10 grid gap-6 md:grid-cols-3">
            {steps.map((s, i) => (
              <li key={s.title} className="relative rounded-card border border-line/70 p-6">
                <span className="flex h-10 w-10 items-center justify-center rounded-full bg-primary text-lg font-bold text-white">{i + 1}</span>
                <h3 className="mt-4 text-lg font-semibold">{s.title}</h3>
                <p className="mt-1.5 text-base text-ink-muted">{s.text}</p>
              </li>
            ))}
          </ol>

          <div className="mt-12 rounded-card bg-app p-6 sm:p-8">
            <p className="text-base font-semibold">{t("Pensée pour tous les petits métiers :")}</p>
            <ul className="mt-3 flex flex-wrap gap-2">
              {trades.map((x) => (
                <li key={x} className="rounded-full border border-line bg-white px-3 py-1.5 text-sm font-medium text-ink">{x}</li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      {/* ---- Confiance ---- */}
      <section className="border-y border-line/60 bg-app py-12">
        <div className="mx-auto grid max-w-6xl gap-6 px-4 sm:grid-cols-3 sm:px-6">
          {[
            { icon: ShieldCheck, title: t("Tes chiffres restent à toi"), text: t("Chaque compte est protégé : personne d'autre ne voit tes opérations.") },
            { icon: Sparkles, title: t("Simple comme un cahier"), text: t("Gros chiffres, icônes claires, pas de mots compliqués.") },
            { icon: TrendingUp, title: t("Des décisions plus sûres"), text: t("Tes meilleurs jours, tes plus grosses dépenses, ce que te doivent tes clients.") },
          ].map(({ icon: Icon, title, text }) => (
            <div key={title} className="flex gap-4">
              <Icon size={24} className="mt-0.5 shrink-0 text-primary-dark" />
              <div>
                <p className="font-semibold">{title}</p>
                <p className="mt-1 text-base text-ink-muted">{text}</p>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* ---- Appel final ---- */}
      <section className="py-16 lg:py-24">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <div className="relative overflow-hidden rounded-[24px] bg-primary-dark px-6 py-12 text-center text-white sm:px-12">
            <div className="pointer-events-none absolute -left-20 -top-20 h-64 w-64 rounded-full bg-white/10 blur-2xl" aria-hidden />
            <h2 className="text-3xl font-bold tracking-tight sm:text-4xl">{t("Sache enfin combien tu gagnes.")}</h2>
            <p className="mx-auto mt-3 max-w-xl text-lg text-primary-light">{t("Commence aujourd'hui. C'est gratuit et ça prend une minute.")}</p>
            <Link href="/register" className="btn mt-8 h-14 bg-white px-8 text-lg text-primary-dark hover:bg-primary-light">
              {t("Créer mon compte gratuit")} <ArrowRight size={20} />
            </Link>
          </div>
        </div>
      </section>

      <footer className="border-t border-line/70 py-8">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-4 px-4 text-sm text-ink-muted sm:flex-row sm:px-6">
          <Logo />
          <p>{t("© {annee} MonBenef · Fait pour les commerçants du Cameroun", { annee: new Date().getFullYear() })}</p>
          <LangSwitch />
        </div>
      </footer>
    </div>
  );
}

/** Aperçu du tableau de bord dans un téléphone (illustration en HTML) */
function PhoneMockup() {
  return (
    <div className="relative mx-auto w-full max-w-[340px]" aria-hidden>
      <div className="absolute -inset-6 rounded-[48px] bg-gradient-to-br from-primary/20 to-secondary/20 blur-2xl" />
      <div className="relative rounded-[40px] border-[10px] border-ink bg-app p-4 shadow-2xl">
        <div className="mx-auto mb-4 h-1.5 w-20 rounded-full bg-ink/80" />
        <p className="text-xs text-ink-muted">{t("Mercredi")}</p>
        <p className="text-lg font-bold">{t("Bonjour Brigitte")}</p>

        <div className="mt-3 rounded-card border-l-4 border-primary bg-white p-4 shadow-sm">
          <p className="text-xs font-medium text-ink-muted">{t("Bénéfice du jour")}</p>
          <p className="amount mt-1 text-3xl text-primary-dark">15 000 FCFA</p>
          <p className="mt-1 text-xs text-ink-muted">{t("Tu gardes {n} % de ce que tu vends", { n: 38 })}</p>
        </div>

        <div className="mt-3 grid grid-cols-2 gap-3">
          <div className="rounded-card bg-white p-3 shadow-sm">
            <p className="flex items-center gap-1 text-xs text-ink-muted"><TrendingUp size={14} className="text-primary" /> {t("Ventes")}</p>
            <p className="amount mt-1 text-base">39 500</p>
          </div>
          <div className="rounded-card bg-white p-3 shadow-sm">
            <p className="flex items-center gap-1 text-xs text-ink-muted"><TrendingDown size={14} className="text-secondary" /> {t("Dépenses")}</p>
            <p className="amount mt-1 text-base">24 500</p>
          </div>
        </div>

        <div className="mt-3 rounded-card bg-white p-3 shadow-sm">
          <p className="text-xs font-semibold text-ink">{t("Mon argent")}</p>
          <div className="mt-2 space-y-1.5 text-xs">
            {[
              { c: "#10B981", l: t("Espèces"), v: "21 300" },
              { c: "#F5C400", l: "MTN MoMo", v: "8 750" },
              { c: "#FF7900", l: "Orange Money", v: "3 200" },
            ].map((w) => (
              <div key={w.l} className="flex items-center justify-between">
                <span className="flex items-center gap-1.5"><span className="h-2 w-2 rounded-full" style={{ background: w.c }} /> {w.l}</span>
                <span className="amount">{w.v}</span>
              </div>
            ))}
          </div>
        </div>

        <div className="mt-3 grid grid-cols-2 gap-2">
          <div className="flex h-10 items-center justify-center gap-1 rounded-btn bg-primary text-sm font-semibold text-white"><TrendingUp size={16} /> {t("Vente")}</div>
          <div className="flex h-10 items-center justify-center gap-1 rounded-btn bg-secondary text-sm font-semibold text-white"><TrendingDown size={16} /> {t("Dépense")}</div>
        </div>
      </div>
    </div>
  );
}
