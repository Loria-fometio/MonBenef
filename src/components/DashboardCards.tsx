import { TrendingDown, TrendingUp, PiggyBank } from "lucide-react";
import type { Summary } from "@/types";
import { cn, formatFCFA, marginRate } from "@/lib/utils";

export function DashboardCards({ summary, loading }: { summary: Summary | null; loading?: boolean }) {
  const s = summary ?? { total_ventes: 0, total_depenses: 0, benefice: 0, nb_transactions: 0 };
  const margin = marginRate(s.total_ventes, s.benefice);
  const negative = s.benefice < 0;

  return (
    <div className={cn("space-y-3", loading && "animate-pulse")}>
      <div className={cn("card border-l-4", negative ? "border-danger" : "border-primary")}>
        <div className="flex items-center gap-1 text-sm text-ink-muted">
          <PiggyBank size={20} className={negative ? "text-danger" : "text-primary"} />
          <span>Bénéfice net</span>
        </div>
        <p className={cn("amount mt-1 text-[2rem] leading-tight", negative ? "text-danger" : "text-primary-dark")}>
          {formatFCFA(s.benefice)}
        </p>
        <p className="mt-1 text-sm text-ink-muted">
          {s.nb_transactions === 0
            ? "Aucune transaction sur cette période"
            : negative
              ? "Tu as plus dépensé que vendu sur cette période"
              : margin !== null
                ? `Tu gardes ${margin} % de ce que tu vends`
                : "Pas encore de vente sur cette période"}
        </p>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div className="card">
          <div className="flex items-center gap-1 text-sm text-ink-muted">
            <TrendingUp size={20} className="text-primary" />
            <span>Ventes</span>
          </div>
          <p className="amount mt-1 text-lg font-semibold text-ink">{formatFCFA(s.total_ventes)}</p>
        </div>
        <div className="card">
          <div className="flex items-center gap-1 text-sm text-ink-muted">
            <TrendingDown size={20} className="text-secondary-dark" />
            <span>Dépenses</span>
          </div>
          <p className="amount mt-1 text-lg font-semibold text-ink">{formatFCFA(s.total_depenses)}</p>
        </div>
      </div>
    </div>
  );
}
