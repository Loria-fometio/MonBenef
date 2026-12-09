"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Eye, EyeOff, Loader2, PlayCircle } from "lucide-react";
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

  return (
    <div className="min-h-screen bg-app">
      <div className="bg-primary-dark px-4 pb-16 pt-12 text-white">
        <div className="mx-auto max-w-app">
          <Logo light size="lg" />
          <p className="mt-3 text-lg text-primary-light">Ton bénéfice, en un clin d&apos;œil</p>
        </div>
      </div>
      <div className="mx-auto -mt-10 max-w-app px-4 pb-10">
        <form onSubmit={submit} className="card space-y-4 p-5" noValidate>
          <h1 className="text-2xl font-bold">{register ? "Créer mon compte" : "Me connecter"}</h1>

          {register && (
            <div>
              <label htmlFor="name" className="label">Ton nom</label>
              <input id="name" className="input" autoComplete="name" placeholder="Ex : Brigitte" value={name} onChange={(e) => setName(e.target.value)} />
            </div>
          )}
          <div>
            <label htmlFor="identifier" className="label">Numéro de téléphone ou email</label>
            <input
              id="identifier"
              className="input"
              autoComplete="username"
              inputMode="text"
              placeholder="6 90 12 34 56"
              value={identifier}
              onChange={(e) => setIdentifier(e.target.value)}
            />
          </div>
          <div>
            <label htmlFor="password" className="label">Mot de passe {register && "(6 caractères minimum)"}</label>
            <div className="relative">
              <input
                id="password"
                type={showPassword ? "text" : "password"}
                className="input pr-12"
                autoComplete={register ? "new-password" : "current-password"}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
              <button
                type="button"
                onClick={() => setShowPassword((s) => !s)}
                aria-label={showPassword ? "Cacher le mot de passe" : "Afficher le mot de passe"}
                className="absolute right-1 top-1 flex h-10 w-10 items-center justify-center text-ink-muted"
              >
                {showPassword ? <EyeOff size={20} /> : <Eye size={20} />}
              </button>
            </div>
          </div>

          {error && <p role="alert" className="rounded-btn bg-red-50 px-4 py-3 text-base font-semibold text-danger">{error}</p>}

          <button type="submit" className="btn-primary w-full" disabled={busy}>
            {busy && <Loader2 size={20} className="animate-spin" />}
            {register ? "Créer mon compte" : "Entrer"}
          </button>

          <p className="text-center text-base text-ink-muted">
            {register ? "Déjà un compte ? " : "Pas encore de compte ? "}
            <Link href={register ? "/login" : "/register"} className="font-semibold text-primary">
              {register ? "Me connecter" : "Créer un compte"}
            </Link>
          </p>
        </form>

        {isDemoMode && (
          <button onClick={tryDemo} disabled={busy} className="btn mt-4 w-full border border-accent/30 bg-white text-accent">
            <PlayCircle size={20} /> Voir une démo
          </button>
        )}
      </div>
    </div>
  );
}
