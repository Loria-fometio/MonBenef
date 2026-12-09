import { t } from "@/i18n";
import Link from "next/link";
import { ChevronRight, Wallet as WalletIcon } from "lucide-react";
import type { Wallet } from "@/types";
import { WALLETS } from "@/lib/ops";
import { cn, formatFCFA } from "@/lib/utils";

/** « Mon argent » : solde de chaque poche */
export function WalletCard({ balances, owed }: { balances: Record<Wallet, number> | null; owed: number }) {
  const total = balances ? WALLETS.reduce((s, w) => s + balances[w.id], 0) : 0;
  return (
    <section className="card space-y-3">
      <div className="flex items-baseline justify-between gap-2">
        <h2 className="flex items-center gap-1.5 text-xl font-semibold">
          <WalletIcon size={20} className="text-primary" /> {t("Mon argent")}
        </h2>
        <p className={cn("amount whitespace-nowrap text-lg", total < 0 ? "text-danger" : "text-ink")}>{formatFCFA(total)}</p>
      </div>
      <div className="grid grid-cols-3 gap-2">
        {WALLETS.map((w) => (
          <div key={w.id} className="rounded-btn bg-app px-2 py-2 text-center">
            <p className="flex items-center justify-center gap-1 text-xs text-ink-muted">
              <span className="h-2 w-2 rounded-full" style={{ background: w.color }} aria-hidden /> {w.short}
            </p>
            <p className={cn("amount whitespace-nowrap text-sm", balances && balances[w.id] < 0 ? "text-danger" : "text-ink")}>
              {balances ? formatFCFA(balances[w.id], false) : "…"}
            </p>
          </div>
        ))}
      </div>
      <div className="grid grid-cols-2 gap-2">
        <Link href="/credit" className="flex items-center justify-between rounded-btn border border-line px-3 py-2">
          <span>
            <span className="block text-xs text-ink-muted">{t("On me doit")}</span>
            <span className="amount block whitespace-nowrap text-sm">{formatFCFA(owed)}</span>
          </span>
          <ChevronRight size={18} className="text-ink-faint" />
        </Link>
        <Link href="/closing" className="flex items-center justify-between rounded-btn border border-line px-3 py-2">
          <span>
            <span className="block text-xs text-ink-muted">{t("Fin de journée")}</span>
            <span className="block text-sm font-semibold">{t("Compter ma caisse")}</span>
          </span>
          <ChevronRight size={18} className="text-ink-faint" />
        </Link>
      </div>
    </section>
  );
}
