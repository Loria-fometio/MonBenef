"use client";


import { t } from "@/i18n";
import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { ChevronRight, MoreHorizontal, Sparkles, TrendingDown, TrendingUp } from "lucide-react";
import type { Budget, CustomerBalance, Period, Summary, Transaction, Wallet } from "@/types";
import { DashboardCards } from "@/components/DashboardCards";
import { PeriodSelector } from "@/components/PeriodSelector";
import { BenefitChart } from "@/components/BenefitChart";
import { BudgetProgress } from "@/components/BudgetProgress";
import { TransactionList } from "@/components/TransactionList";
import { WalletCard } from "@/components/WalletCard";
import { useAuth } from "@/components/Providers";
import { errorMessage, store, type DailyPoint } from "@/lib/store";
import { addDays, formatDayLabel, periodRange, startOfDay } from "@/lib/utils";

export default function DashboardPage() {
  const { profile } = useAuth();
  const [period, setPeriod] = useState<Period>("day");
  const [summary, setSummary] = useState<Summary | null>(null);
  const [daily, setDaily] = useState<DailyPoint[]>([]);
  const [budget, setBudget] = useState<Budget | null>(null);
  const [recent, setRecent] = useState<Transaction[]>([]);
  const [balances, setBalances] = useState<Record<Wallet, number> | null>(null);
  const [customers, setCustomers] = useState<CustomerBalance[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const chartDays = period === "month" ? 30 : 7;

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const { start, end } = periodRange(period);
      const chartStart = addDays(startOfDay(new Date()), -(chartDays - 1));
      const [s, d, budgets, list, bal, cust] = await Promise.all([
        store.getSummary(start, end),
        store.getDaily(chartStart, chartDays),
        store.getBudgets(),
        store.listTransactions({}, 0, 5),
        store.getBalances(),
        store.listCustomers(),
      ]);
      setSummary(s);
      setDaily(d);
      setRecent(list.items);
      setBalances(bal);
      setCustomers(cust);
      setBudget(budgets.find((b) => b.period === period) ?? null);
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setLoading(false);
    }
  }, [period, chartDays]);

  useEffect(() => {
    load();
  }, [load]);

  const owed = customers.reduce((s, c) => s + Math.max(c.owed, 0), 0);
  const names = useMemo(() => Object.fromEntries(customers.map((c) => [c.id, c.name])), [customers]);

  return (
    <div className="space-y-6">
      <header>
        <p className="text-sm text-ink-muted first-letter:uppercase">{formatDayLabel(new Date(), true)}</p>
        <h1 className="text-2xl font-bold">{t("Bonjour")} {profile?.name}</h1>
      </header>

      <PeriodSelector activePeriod={period} onChange={setPeriod} />

      {error && (
        <div role="alert" className="card border border-danger/30 text-base text-danger">
          {error}{" "}
          <button className="font-semibold underline" onClick={load}>
            {t("Réessayer")}
          </button>
        </div>
      )}

      <DashboardCards summary={summary} loading={loading} />

      {budget && summary && <BudgetProgress budget={budget} spent={summary.charges + summary.achatsStock} compact />}

      <div className="grid grid-cols-3 gap-2">
        <Link href="/add?type=vente" className="btn-primary px-2">
          <TrendingUp size={20} /> {t("Vente")}
        </Link>
        <Link href="/add?type=depense" className="btn bg-secondary px-2 text-white hover:bg-secondary-dark">
          <TrendingDown size={20} /> {t("Dépense")}
        </Link>
        <Link href="/add?type=autre" className="btn border border-line bg-white px-2 text-ink">
          <MoreHorizontal size={20} /> {t("Autre")}
        </Link>
      </div>

      <WalletCard balances={balances} owed={owed} />

      <Link href="/advice" className="card flex items-center gap-3 border border-primary/20 bg-primary-light/40">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-primary text-white">
          <Sparkles size={20} />
        </span>
        <span className="flex-1">
          <span className="block text-base font-semibold">{t("Conseils pour mon budget")}</span>
          <span className="block text-sm text-ink-muted">{t("Ce que tes chiffres disent, et quoi faire")}</span>
        </span>
        <ChevronRight size={20} className="text-ink-faint" />
      </Link>

      <section className="card">
        <h2 className="mb-2 text-xl font-semibold">{t("Évolution du bénéfice")}</h2>
        <p className="-mt-1 mb-3 text-sm text-ink-muted">{chartDays} {t("derniers jours · touche une barre pour le détail")}</p>
        <BenefitChart data={daily} />
      </section>

      <section>
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-xl font-semibold">{t("Dernières opérations")}</h2>
          <Link href="/history" className="flex items-center text-sm font-semibold text-accent">
            {t("Tout voir")} <ChevronRight size={18} />
          </Link>
        </div>
        {recent.length > 0 ? (
          <TransactionList transactions={recent} customerNames={names} />
        ) : (
          !loading && <p className="card text-center text-base text-ink-muted">{t("Aucune opération pour l'instant. Appuie sur « + » pour commencer.")}</p>
        )}
      </section>
    </div>
  );
}
