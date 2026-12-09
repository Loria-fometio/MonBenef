"use client";

import { ChevronRight, TrendingUp } from "lucide-react";
import type { Transaction } from "@/types";
import { categoryEmoji, categoryLabel, cn, formatDateTime, formatFCFA } from "@/lib/utils";

export function TransactionList({
  transactions,
  onDelete,
}: {
  transactions: Transaction[];
  onDelete?: (t: Transaction) => void;
}) {
  return (
    <ul className="divide-y divide-line overflow-hidden rounded-card bg-white shadow-sm">
      {transactions.map((t) => {
        const sale = t.type === "vente";
        return (
          <li key={t.id}>
            <Row t={t} onClick={onDelete ? () => onDelete(t) : undefined}>
            <div
              className={cn(
                "flex h-10 w-10 shrink-0 items-center justify-center rounded-full",
                sale ? "bg-primary-light text-primary-dark" : "bg-secondary-light text-secondary-dark",
              )}
              aria-hidden
            >
              {sale ? <TrendingUp size={20} /> : <span className="text-lg">{categoryEmoji(t.category)}</span>}
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2">
                <span className={sale ? "badge-vente" : "badge-depense"}>{sale ? "Vente" : "Dépense"}</span>
                {!sale && <span className="truncate text-sm text-ink-muted">{categoryLabel(t.category)}</span>}
              </div>
              {t.description && <p className="truncate text-base text-ink">{t.description}</p>}
              <p className="text-sm text-ink-muted">{formatDateTime(t.created_at)}</p>
            </div>
            <div className="shrink-0 text-right">
              <p className={cn("amount whitespace-nowrap text-base", sale ? "text-primary-dark" : "text-secondary-text")}>
                {sale ? "+" : "−"}
                {formatFCFA(t.amount)}
              </p>
            </div>
            </Row>
          </li>
        );
      })}
    </ul>
  );
}


function Row({ t, onClick, children }: { t: Transaction; onClick?: () => void; children: React.ReactNode }) {
  const cls = "flex w-full items-center gap-3 px-4 py-3 text-left";
  if (!onClick) return <div className={cls}>{children}</div>;
  return (
    <button type="button" onClick={onClick} className={cn(cls, "hover:bg-app active:bg-app")} aria-label={`${t.type === "vente" ? "Vente" : "Dépense"} de ${formatFCFA(t.amount)}, options`}>
      {children}
      <ChevronRight size={18} className="-mr-2 shrink-0 text-ink-faint" />
    </button>
  );
}
