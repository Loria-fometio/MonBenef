"use client";

import { t } from "@/i18n";
import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, CheckCircle2, Eye, EyeOff, Loader2, Lock, Phone, PlayCircle, User } from "lucide-react";
import { LangSwitch } from "@/components/LangSwitch";
import { Logo } from "@/components/Logo";
import { useAuth } from "@/components/Providers";
import { errorMessage, isDemoMode, store } from "@/lib/store";
import { openDemoAccount } from "@/lib/demo-store";

export function AuthForm({ mode }: { mode: "login" | "register" }) {
  const register = mode === "register";
  const router = useRouter();
  const { profile, refresh } = useAuth();
  const [name, setName] = useState("");
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  // Déjà connectée : on va directement au tableau de bord
  useEffect(() => {
    if (profile) router.replace("/dashboard");
  }, [profile, router]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      if (register) await store.signUp({ name, identifier, password });
      else await store.signIn({ identifier, password });
      await refresh();
      router.replace("/dashboard");
    } catch (err) {
      setError(errorMessage(err));
      setBusy(false);
    }
  }

  async function tryDemo() {
    setBusy(true);
    await openDemoAccount();
    await refresh();
    router.replace("/dashboard");
  }

  const perks = [t("Ton bénéfice du jour, sans calcul"), t("Carnet de crédit et rappels WhatsApp"), t("Espèces, MoMo et Orange Money au même endroit"), t("Marche même sans internet")];

  return (
    <div className="min-h-screen bg-app lg:grid lg:grid-cols-[1fr_minmax(480px,560px)]">
      {/* ---- Panneau de marque (grand écran) / bandeau (téléphone) ---- */}
      <aside className="relative overflow-hidden bg-primary-dark px-4 pb-16 pt-6 text-white sm:px-8 lg:flex lg:flex-col lg:justify-between lg:p-12">
        <div className="pointer-events-none absolute -right-24 -top-24 h-80 w-80 rounded-full bg-primary/40 blur-3xl" aria-hidden />
        <div className="pointer-events-none absolute -bottom-32 -left-16 h-80 w-80 rounded-full bg-secondary/20 blur-3xl" aria-hidden />
        <div className="relative flex items-center justify-between gap-3">
          <Link href="/" aria-label={t("Accueil MonBenef")}>
            <Logo light />
          </Link>
          <LangSwitch light className="lg:hidden" />
        </div>
        <div className="relative mt-8 lg:mt-0 lg:max-w-lg">
          <h2 className="text-3xl font-bold tracking-tight lg:text-5xl">{t("Ton bénéfice, en un clin d'œil.")}</h2>
          <p className="mt-3 hidden text-lg text-primary-light lg:block">
            {t("MonBenef remplace le cahier : note tes ventes et tes dépenses en quelques secondes et sache chaque soir combien tu as vraiment gagné.")}
          </p>
          <ul className="mt-8 hidden space-y-3 lg:block">
            {perks.map((p) => (
              <li key={p} className="flex items-center gap-3 text-lg">
                <CheckCircle2 size={22} className="shrink-0 text-primary-light" /> {p}
              </li>
            ))}
          </ul>
        </div>
        <p className="relative hidden text-sm text-primary-light/80 lg:block">{t("© {annee} MonBenef · Fait pour les commerçants du Cameroun", { annee: new Date().getFullYear() })}</p>
      </aside>

      {/* ---- Formulaire ---- */}
      <main className="relative -mt-10 px-4 pb-10 lg:mt-0 lg:flex lg:flex-col lg:justify-center lg:px-12">
        <div className="mb-6 hidden items-center justify-between lg:flex">
          <Link href="/" className="inline-flex items-center gap-1 text-base font-semibold text-ink-muted hover:text-ink">
            <ArrowLeft size={18} /> {t("Accueil")}
          </Link>
          <LangSwitch />
        </div>
        <div className="mx-auto w-full max-w-app">
          <form onSubmit={submit} className="card space-y-4 p-6 shadow-lg lg:p-8 lg:shadow-sm" noValidate>
            <div>
              <h1 className="text-2xl font-bold tracking-tight">{register ? t("Créer mon compte") : t("Bon retour !")}</h1>
              <p className="mt-1 text-base text-ink-muted">
                {register ? t("Gratuit, en moins d'une minute. Pas de SMS.") : t("Connecte-toi pour voir ton bénéfice.")}
              </p>
            </div>

            {register && (
              <div>
                <label htmlFor="name" className="label">{t("Ton nom")}</label>
                <div className="relative">
                  <User size={20} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ink-faint" />
                  <input id="name" className="input pl-10" autoComplete="name" placeholder={t("Ex : Brigitte")} value={name} onChange={(e) => setName(e.target.value)} />
                </div>
              </div>
            )}
            <div>
              <label htmlFor="identifier" className="label">{t("Numéro de téléphone ou email")}</label>
              <div className="relative">
                <Phone size={20} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ink-faint" />
                <input
                  id="identifier"
                  className="input pl-10"
                  autoComplete="username"
                  inputMode="text"
                  placeholder="6 90 12 34 56"
                  value={identifier}
                  onChange={(e) => setIdentifier(e.target.value)}
                />
              </div>
            </div>
            <div>
              <label htmlFor="password" className="label">
                {t("Mot de passe")} {register && <span className="text-ink-faint">{t("(6 caractères minimum)")}</span>}
              </label>
              <div className="relative">
                <Lock size={20} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ink-faint" />
                <input
                  id="password"
                  type={showPassword ? "text" : "password"}
                  className="input pl-10 pr-12"
                  autoComplete={register ? "new-password" : "current-password"}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((s) => !s)}
                  aria-label={showPassword ? t("Cacher le mot de passe") : t("Afficher le mot de passe")}
                  className="absolute right-1 top-1 flex h-10 w-10 items-center justify-center text-ink-muted"
                >
                  {showPassword ? <EyeOff size={20} /> : <Eye size={20} />}
                </button>
              </div>
            </div>

            {error && <p role="alert" className="rounded-btn bg-red-50 px-4 py-3 text-base font-semibold text-danger">{error}</p>}

            <button type="submit" className="btn-primary w-full shadow-md shadow-primary/20" disabled={busy}>
              {busy && <Loader2 size={20} className="animate-spin" />}
              {register ? t("Créer mon compte") : t("Me connecter")}
            </button>

            {register && <p className="text-center text-xs text-ink-faint">{t("Tes données sont protégées et ne sont jamais partagées.")}</p>}

            <div className="border-t border-line pt-4 text-center text-base text-ink-muted">
              {register ? t("Déjà un compte ?") : t("Pas encore de compte ?")}{" "}
              <Link href={register ? "/login" : "/register"} className="font-semibold text-primary-dark hover:underline">
                {register ? t("Me connecter") : t("Créer un compte")}
              </Link>
            </div>
          </form>

          {isDemoMode && (
            <button onClick={tryDemo} disabled={busy} className="btn mt-4 w-full border border-accent/30 bg-white text-accent hover:bg-accent/5">
              <PlayCircle size={20} /> {t("Voir une démo")}
            </button>
          )}
          <Link href="/" className="mt-6 flex items-center justify-center gap-1 text-base font-semibold text-ink-muted lg:hidden">
            <ArrowLeft size={18} /> {t("Découvrir MonBenef")}
          </Link>
        </div>
      </main>
    </div>
  );
}
