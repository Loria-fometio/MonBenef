"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { ChevronRight, Sparkles, TrendingDown, TrendingUp } from "lucide-react";
import type { Budget, Period, Summary, Transaction } from "@/types";
import { DashboardCards } from "@/components/DashboardCards";
import { PeriodSelector } from "@/components/PeriodSelector";
import { BenefitChart } from "@/components/BenefitChart";
import { BudgetProgress } from "@/components/BudgetProgress";
import { TransactionList } from "@/components/TransactionList";
import { useAuth } from "@/components/Providers";
import { errorMessage, store, type DailyPoint } from "@/lib/store";
import { addDays, formatDayLabel, periodRange, startOfDay } from "@/lib/utils";

export default function DashboardPage() {
  const { profile } = useAuth();
  const [period, setPeriod] = useState<Period>("day");
  const [summary, setSummary] = useState<Summary | null>(null);
  const [daily, setDaily] = useState<DailyPoint[]>([]);
  const [budget, setBudget] = useState<Budget | null>(null);
  const [budgetSpent, setBudgetSpent] = useState(0);
  const [recent, setRecent] = useState<Transaction[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const chartDays = period === "month" ? 30 : 7;

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const { start, end } = periodRange(period);
      const chartStart = addDays(startOfDay(new Date()), -(chartDays - 1));
      const [s, d, budgets, list] = await Promise.all([
        store.getSummary(start, end),
        store.getDaily(chartStart, chartDays),
        store.getBudgets(),
        store.listTransactions({}, 0, 5),
      ]);
      setSummary(s);
      setDaily(d);
      setRecent(list.items);
      setBudget(budgets.find((b) => b.period === period) ?? null);
      setBudgetSpent(s.total_depenses);
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setLoading(false);
    }
  }, [period, chartDays]);

  useEffect(() => {
    load();
  }, [load]);

  const firstName = profile?.name;

  return (
    <div className="space-y-6">
      <header>
        <p className="text-sm text-ink-muted first-letter:uppercase">{formatDayLabel(new Date(), true)}</p>
        <h1 className="text-2xl font-bold">Bonjour {firstName} 👋</h1>
      </header>

      <PeriodSelector activePeriod={period} onChange={setPeriod} />

      {error && (
        <div role="alert" className="card border border-danger/30 text-base text-danger">
          {error}{" "}
          <button className="font-semibold underline" onClick={load}>Réessayer</button>
        </div>
      )}

      <DashboardCards summary={summary} loading={loading} />

      {budget && <BudgetProgress budget={budget} spent={budgetSpent} compact />}

      <div className="grid grid-cols-2 gap-3">
        <Link href="/add?type=vente" className="btn-primary">
          <TrendingUp size={20} /> Vente
        </Link>
        <Link href="/add?type=depense" className="btn bg-secondary text-white hover:bg-secondary-dark">
          <TrendingDown size={20} /> Dépense
        </Link>
      </div>

      <Link href="/advice" className="card flex items-center gap-3 border border-primary/20 bg-primary-light/40">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-primary text-white">
          <Sparkles size={20} />
        </span>
        <span className="flex-1">
          <span className="block text-base font-semibold">Conseils pour mon budget</span>
          <span className="block text-sm text-ink-muted">Ce que tes chiffres disent, et quoi faire</span>
        </span>
        <ChevronRight size={20} className="text-ink-faint" />
      </Link>

      <section className="card">
        <h2 className="mb-2 text-xl font-semibold">Évolution du bénéfice</h2>
        <p className="-mt-1 mb-3 text-sm text-ink-muted">{chartDays} derniers jours · touche une barre pour le détail</p>
        <BenefitChart data={daily} />
      </section>

      <section>
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-xl font-semibold">Dernières transactions</h2>
          <Link href="/history" className="flex items-center text-sm font-semibold text-accent">
            Tout voir <ChevronRight size={18} />
          </Link>
        </div>
        {recent.length > 0 ? (
          <TransactionList transactions={recent} />
        ) : (
          !loading && <p className="card text-center text-base text-ink-muted">Aucune transaction pour l&apos;instant. Appuie sur « + » pour commencer.</p>
        )}
      </section>
    </div>
  );
}
