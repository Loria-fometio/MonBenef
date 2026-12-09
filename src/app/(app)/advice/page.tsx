"use client";


import { getLang, t } from "@/i18n";
import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { AlertTriangle, ArrowLeft, Loader2, PartyPopper, PiggyBank, RefreshCw, Sparkles, TrendingUp, Wallet } from "lucide-react";
import { type Advice, type Stats, computeStats, ruleBasedAdvice } from "@/lib/advice";
import { errorMessage, isDemoMode, store } from "@/lib/store";
import { getSupabase } from "@/lib/supabase";
import { addDays, cn, formatFCFA, startOfDay } from "@/lib/utils";

const ICONS = {
  economie: { icon: PiggyBank, cls: "bg-primary-light text-primary-dark" },
  budget: { icon: Wallet, cls: "bg-accent/10 text-accent" },
  ventes: { icon: TrendingUp, cls: "bg-primary-light text-primary-dark" },
  alerte: { icon: AlertTriangle, cls: "bg-red-50 text-danger" },
  bravo: { icon: PartyPopper, cls: "bg-secondary-light text-secondary-dark" },
} as const;

type Source = "ia" | "regles";

async function askAI(stats: Stats): Promise<Advice | null> {
  if (isDemoMode) return null;
  const { data } = await getSupabase().auth.getSession();
  const token = data.session?.access_token;
  if (!token) return null;
  const res = await fetch("/api/advice", {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}`, "X-Lang": getLang() },
    body: JSON.stringify(stats),
  });
  if (!res.ok) return null;
  return ((await res.json()) as { advice: Advice }).advice;
}

export default function AdvicePage() {
  const [stats, setStats] = useState<Stats | null>(null);
  const [advice, setAdvice] = useState<Advice | null>(null);
  const [source, setSource] = useState<Source>("regles");
  const [loading, setLoading] = useState(true);
  const [thinking, setThinking] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const start = addDays(startOfDay(new Date()), -37);
      const [list, budgets, customers] = await Promise.all([store.listTransactions({ start }, 0, 5000), store.getBudgets(), store.listCustomers()]);
      const s = computeStats(list.items, budgets, customers.reduce((sum, c) => sum + Math.max(c.owed, 0), 0));
      setStats(s);
      setLoading(false);

      setThinking(true);
      let ai: Advice | null = null;
      try {
        ai = await askAI(s);
      } catch {
        ai = null; // pas de réseau ou IA indisponible : on garde les conseils automatiques
      }
      setAdvice(ai ?? ruleBasedAdvice(s));
      setSource(ai ? "ia" : "regles");
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setLoading(false);
      setThinking(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  return (
    <div className="space-y-5">
      <header className="flex items-center gap-2">
        <Link href="/dashboard" aria-label={t("Retour")} className="-ml-2 flex h-10 w-10 items-center justify-center rounded-full hover:bg-line/60">
          <ArrowLeft size={24} />
        </Link>
        <h1 className="text-2xl font-bold">{t("Mes conseils")}</h1>
      </header>

      {error && (
        <div role="alert" className="card text-base text-danger">
          {error} <button className="font-semibold underline" onClick={load}>{t("Réessayer")}</button>
        </div>
      )}

      {stats && (
        <div className="grid grid-cols-3 gap-2 text-center">
          <div className="card px-2 py-3">
            <p className="text-xs text-ink-muted">{t("Ventes 30 j")}</p>
            <p className="amount whitespace-nowrap text-sm">{formatFCFA(stats.ventes, false)}</p>
          </div>
          <div className="card px-2 py-3">
            <p className="text-xs text-ink-muted">{t("Dépenses 30 j")}</p>
            <p className="amount whitespace-nowrap text-sm">{formatFCFA(stats.depenses, false)}</p>
          </div>
          <div className="card px-2 py-3">
            <p className="text-xs text-ink-muted">{t("Bénéfice 30 j")}</p>
            <p className={cn("amount whitespace-nowrap text-sm", stats.benefice < 0 ? "text-danger" : "text-primary-dark")}>
              {formatFCFA(stats.benefice, false)}
            </p>
          </div>
        </div>
      )}

      {(loading || thinking) && !advice && (
        <div className="card flex items-center gap-3 text-base text-ink-muted">
          <Loader2 className="animate-spin text-primary" />
          {loading ? t("Je regarde tes chiffres…") : t("Je prépare tes conseils…")}
        </div>
      )}

      {advice && (
        <>
          <div className="card border-l-4 border-primary">
            <p className="flex items-center gap-1.5 text-sm font-semibold text-primary-dark">
              <Sparkles size={18} /> {source === "ia" ? t("Analyse de ton assistant MonBenef") : t("Ce que disent tes chiffres")}
            </p>
            <p className="mt-1 text-base">{advice.resume}</p>
          </div>

          <ul className="space-y-3">
            {advice.conseils.map((c, i) => {
              const { icon: Icon, cls } = ICONS[c.type] ?? ICONS.economie;
              return (
                <li key={i} className="card flex gap-3">
                  <span className={cn("flex h-10 w-10 shrink-0 items-center justify-center rounded-full", cls)}>
                    <Icon size={20} />
                  </span>
                  <div>
                    <p className="text-base font-semibold">{c.titre}</p>
                    <p className="mt-0.5 text-base text-ink-muted">{c.detail}</p>
                  </div>
                </li>
              );
            })}
          </ul>

          <button onClick={load} disabled={thinking} className="btn-secondary w-full border border-line bg-white">
            <RefreshCw size={18} className={thinking ? "animate-spin" : ""} /> {t("Actualiser mes conseils")}
          </button>
          <p className="text-center text-sm text-ink-faint">
            {source === "ia"
              ? t("Conseils générés par l'IA à partir de tes montants seulement (pas ton nom ni ton numéro).")
              : isDemoMode
                ? t("Conseils automatiques. L'IA est disponible quand l'appli est reliée à son serveur.")
                : t("Conseils automatiques (l'IA n'a pas pu répondre, réessaie plus tard).")}
          </p>
        </>
      )}
    </div>
  );
}
