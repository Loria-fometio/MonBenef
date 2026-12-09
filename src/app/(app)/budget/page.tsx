"use client";


import { t } from "@/i18n";
import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Loader2, Sparkles, Trash2, Wallet } from "lucide-react";
import type { Budget, Period } from "@/types";
import { BudgetProgress } from "@/components/BudgetProgress";
import { PeriodSelector } from "@/components/PeriodSelector";
import { useToast } from "@/components/Providers";
import { errorMessage, store } from "@/lib/store";
import { PERIOD_BUDGET_LABELS, formatFCFA, parseAmount, periodRange } from "@/lib/utils";

export default function BudgetPage() {
  const toast = useToast();
  const [period, setPeriod] = useState<Period>("week");
  const [budgets, setBudgets] = useState<Budget[]>([]);
  const [spent, setSpent] = useState<Record<Period, number>>({ day: 0, week: 0, month: 0 });
  const [amount, setAmount] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    try {
      const list = await store.getBudgets();
      const entries = await Promise.all(
        (["day", "week", "month"] as Period[]).map(async (p) => {
          const { start, end } = periodRange(p);
          return [p, ((s) => s.charges + s.achatsStock)(await store.getSummary(start, end))] as const;
        }),
      );
      setBudgets(list);
      setSpent(Object.fromEntries(entries) as Record<Period, number>);
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const current = budgets.find((b) => b.period === period);

  useEffect(() => {
    setAmount(current ? String(current.amount) : "");
    setError(null);
  }, [period, current]);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    const value = parseAmount(amount);
    if (value === null) return setError(t("Entre un montant valide"));
    setSaving(true);
    setError(null);
    try {
      await store.saveBudget(period, value);
      toast(`${PERIOD_BUDGET_LABELS[period]} : ${formatFCFA(value)}`);
      await load();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setSaving(false);
    }
  }

  async function remove() {
    try {
      await store.deleteBudget(period);
      toast(t("Budget supprimé"));
      await load();
    } catch (err) {
      toast(errorMessage(err), "error");
    }
  }

  const sorted = (["day", "week", "month"] as Period[])
    .map((p) => budgets.find((b) => b.period === p))
    .filter((b): b is Budget => !!b);

  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-2xl font-bold">{t("Budget")}</h1>
        <p className="mt-1 text-base text-ink-muted">{t("Fixe un plafond de dépenses pour protéger ton bénéfice. On te prévient à 80 %.")}</p>
      </header>

      <form onSubmit={save} className="card space-y-4 p-5" noValidate>
        <PeriodSelector activePeriod={period} onChange={setPeriod} />
        <div>
          <label htmlFor="budget" className="label">{PERIOD_BUDGET_LABELS[period]} (FCFA)</label>
          <input
            id="budget"
            inputMode="numeric"
            className="input text-lg font-semibold"
            placeholder={t("Ex : 15 000")}
            value={amount}
            onChange={(e) => setAmount(e.target.value.replace(/[^\d\s]/g, ""))}
          />
        </div>
        {error && <p role="alert" className="rounded-btn bg-red-50 px-4 py-3 font-semibold text-danger">{error}</p>}
        <div className="flex gap-3">
          <button type="submit" className="btn-primary flex-1" disabled={saving}>
            {saving && <Loader2 size={20} className="animate-spin" />}
            {current ? t("Mettre à jour") : t("Enregistrer")}
          </button>
          {current && (
            <button type="button" onClick={remove} aria-label={t("Supprimer ce budget")} className="btn border border-line bg-white px-4 text-danger">
              <Trash2 size={20} />
            </button>
          )}
        </div>
      </form>

      <section className="space-y-3">
        <h2 className="text-xl font-semibold">{t("Mes budgets")}</h2>
        {sorted.map((b) => (
          <BudgetProgress key={b.id} budget={b} spent={spent[b.period]} />
        ))}
        {!loading && sorted.length === 0 && (
          <div className="card flex items-center gap-3 text-base text-ink-muted">
            <Wallet className="shrink-0 text-ink-faint" />
            {t("Aucun budget pour l'instant.")}
          </div>
        )}
        <Link href="/advice" className="flex items-center justify-center gap-2 py-2 text-base font-semibold text-primary-dark">
          <Sparkles size={18} /> {t("Quel budget me conseilles-tu ?")}
        </Link>
      </section>
    </div>
  );
}
