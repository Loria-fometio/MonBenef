import { Home, PiggyBank, TrendingDown, TrendingUp } from "lucide-react";
import type { Summary } from "@/types";
import { emptySummary } from "@/lib/ops";
import { cn, formatFCFA, marginRate } from "@/lib/utils";

export function DashboardCards({ summary, loading }: { summary: Summary | null; loading?: boolean }) {
  const s = summary ?? emptySummary();
  const margin = marginRate(s.ventes, s.benefice);
  const negative = s.benefice < 0;
  const sorties = s.charges + s.achatsStock;

  return (
    <div className={cn("space-y-3", loading && "animate-pulse")}>
      <div className={cn("card border-l-4", negative ? "border-danger" : "border-primary")}>
        <div className="flex items-center gap-1 text-sm text-ink-muted">
          <PiggyBank size={20} className={negative ? "text-danger" : "text-primary"} />
          <span>Bénéfice</span>
        </div>
        <p className={cn("amount mt-1 text-[2rem] leading-tight", negative ? "text-danger" : "text-primary-dark")}>{formatFCFA(s.benefice)}</p>
        <p className="mt-1 text-sm text-ink-muted">
          {s.nb === 0
            ? "Aucune opération sur cette période"
            : negative && s.achatsStock > 0
              ? `Normal un jour d'achat de stock (${formatFCFA(s.achatsStock)}) : il sera revendu les jours suivants`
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
          <p className="amount mt-1 text-lg font-semibold text-ink">{formatFCFA(s.ventes)}</p>
          {s.ventesCredit > 0 && <p className="text-sm text-ink-muted">dont {formatFCFA(s.ventesCredit, false)} à crédit</p>}
        </div>
        <div className="card">
          <div className="flex items-center gap-1 text-sm text-ink-muted">
            <TrendingDown size={20} className="text-secondary-dark" />
            <span>Dépenses</span>
          </div>
          <p className="amount mt-1 text-lg font-semibold text-ink">{formatFCFA(sorties)}</p>
          {s.achatsStock > 0 && <p className="text-sm text-ink-muted">dont {formatFCFA(s.achatsStock, false)} de stock</p>}
        </div>
      </div>
      {(s.retraitsPerso > 0 || s.epargne > 0) && (
        <div className="flex items-center gap-2 rounded-btn bg-white/60 px-4 py-2 text-sm text-ink-muted">
          <Home size={18} className="shrink-0" />
          <span>
            Pris pour la maison : <span className="amount text-ink">{formatFCFA(s.retraitsPerso)}</span>
            {s.epargne > 0 && (
              <>
                {" "}· Épargne : <span className="amount text-ink">{formatFCFA(s.epargne)}</span>
              </>
            )}
          </span>
        </div>
      )}
    </div>
  );
}
