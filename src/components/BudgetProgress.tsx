import { t } from "@/i18n";
import Link from "next/link";
import { AlertTriangle, Bell, CheckCircle2, XCircle } from "lucide-react";
import type { Budget } from "@/types";
import { PERIOD_BUDGET_LABELS, budgetLevel, budgetProgress, cn, formatFCFA } from "@/lib/utils";

export function BudgetProgress({ budget, spent, compact = false }: { budget: Budget; spent: number; compact?: boolean }) {
  const progress = budgetProgress(spent, budget.amount);
  const level = budgetLevel(progress);
  const remaining = budget.amount - spent;

  const bar = { ok: "bg-primary", warning: "bg-secondary", over: "bg-danger" }[level];

  return (
    <div className="card">
      <div className="flex flex-wrap items-baseline justify-between gap-x-2">
        <p className="text-base font-semibold">{PERIOD_BUDGET_LABELS[budget.period]}</p>
        <p className="whitespace-nowrap text-sm text-ink-muted">
          <span className="amount text-ink">{formatFCFA(spent, false)}</span> / {formatFCFA(budget.amount)}
        </p>
      </div>
      <div
        className="mt-3 h-3 w-full overflow-hidden rounded-full bg-line"
        role="progressbar"
        aria-valuenow={progress}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-label={t("{n} % du budget utilisé", { n: progress })}
      >
        <div className={cn("h-full rounded-full transition-all", bar)} style={{ width: `${Math.min(progress, 100)}%` }} />
      </div>
      <div className="mt-2 flex items-start gap-1.5 text-sm">
        {level === "ok" && (
          <>
            <CheckCircle2 size={18} className="mt-0.5 shrink-0 text-primary" />
            <span className="text-ink-muted">
              {t("Il te reste")} <span className="amount text-ink">{formatFCFA(remaining)}</span> ({progress} {t("% utilisé)")}
            </span>
          </>
        )}
        {level === "warning" && (
          <>
            <AlertTriangle size={18} className="mt-0.5 shrink-0 text-secondary-dark" />
            <span className="font-semibold text-secondary-text">
              {t("Attention, tu approches de ton budget ! (")}{progress} {t("%) Il reste")} {formatFCFA(remaining)}.
            </span>
          </>
        )}
        {level === "over" && (
          <>
            <XCircle size={18} className="mt-0.5 shrink-0 text-danger" />
            <span className="font-semibold text-danger">
              {t("Budget dépassé de")} {formatFCFA(-remaining)} ({progress} %)
            </span>
          </>
        )}
      </div>
      {compact && level !== "ok" && (
        <Link href="/budget" className="mt-2 inline-flex items-center gap-1 text-sm font-semibold text-accent">
          <Bell size={16} /> {t("Voir mon budget")}
        </Link>
      )}
    </div>
  );
}
