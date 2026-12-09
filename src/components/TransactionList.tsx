"use client";


import { t as tr } from "@/i18n";
import { ChevronRight } from "lucide-react";
import type { Transaction } from "@/types";
import { OpBadgeIcon } from "@/components/icons";
import { OPS, walletLabel } from "@/lib/ops";
import { txCategoryLabel, cn, formatDateTime, formatFCFA } from "@/lib/utils";

/** Signe affiché : + argent qui rentre / vente, − argent qui sort / perte, rien pour un transfert */
function sign(t: Transaction) {
  const op = OPS[t.type];
  if (t.type === "transfert") return "";
  if (op.profit > 0 || op.cash > 0) return "+";
  return "−";
}

const AMOUNT_TONE = { green: "text-primary-dark", orange: "text-secondary-text", blue: "text-accent", gray: "text-ink", red: "text-danger" } as const;

export function TransactionList({
  transactions,
  customerNames = {},
  onSelect,
}: {
  transactions: Transaction[];
  customerNames?: Record<string, string>;
  onSelect?: (t: Transaction) => void;
}) {
  return (
    <ul className="divide-y divide-line overflow-hidden rounded-card bg-white shadow-sm">
      {transactions.map((t) => {
        const op = OPS[t.type];
        const detail =
          t.type === "depense"
            ? txCategoryLabel(t)
            : t.customer_id
              ? customerNames[t.customer_id] ?? tr("Client")
              : t.type === "transfert"
                ? `${walletLabel(t.wallet)} → ${walletLabel(t.to_wallet)}`
                : t.wallet && t.wallet !== "especes"
                  ? walletLabel(t.wallet)
                  : null;
        const content = (
          <>
            <OpBadgeIcon type={t.type} category={t.category} />
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2">
                <span className={cn("rounded-badge px-2 py-0.5 text-xs font-medium", BADGE[op.tone])}>{op.short}</span>
                {detail && <span className="truncate text-sm text-ink-muted">{detail}</span>}
              </div>
              {t.description && <p className="truncate text-base text-ink">{t.description}</p>}
              <p className="text-sm text-ink-muted">{formatDateTime(t.occurred_at)}</p>
            </div>
            <p className={cn("amount shrink-0 whitespace-nowrap text-base", AMOUNT_TONE[op.tone])}>
              {sign(t)}
              {formatFCFA(t.amount)}
            </p>
          </>
        );
        return (
          <li key={t.id}>
            {onSelect ? (
              <button
                type="button"
                onClick={() => onSelect(t)}
                className="flex w-full items-center gap-3 px-4 py-3 text-left hover:bg-app active:bg-app"
                aria-label={`${op.label} · ${formatFCFA(t.amount)}`}
              >
                {content}
                <ChevronRight size={18} className="-mr-2 shrink-0 text-ink-faint" />
              </button>
            ) : (
              <div className="flex items-center gap-3 px-4 py-3">{content}</div>
            )}
          </li>
        );
      })}
    </ul>
  );
}

const BADGE = {
  green: "bg-primary-light text-primary-text",
  orange: "bg-secondary-light text-secondary-text",
  blue: "bg-accent/10 text-accent",
  gray: "bg-line text-ink-muted",
  red: "bg-red-50 text-danger",
} as const;
