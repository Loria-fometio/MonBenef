"use client";

import { useCallback, useEffect, useState } from "react";
import { Calendar, Loader2 } from "lucide-react";
import type { Transaction, TransactionFilters, TransactionType } from "@/types";
import { TransactionList } from "@/components/TransactionList";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import { useToast } from "@/components/Providers";
import { errorMessage, store } from "@/lib/store";
import { addDays, cn, dateInputToDate, formatDateTime, formatFCFA, periodRange, toDateInput } from "@/lib/utils";

const PAGE_SIZE = 20;
type Range = "all" | "day" | "week" | "month" | "custom";

const RANGE_LABELS: Record<Range, string> = {
  all: "Tout",
  day: "Aujourd'hui",
  week: "Semaine",
  month: "Mois",
  custom: "Dates",
};

export default function HistoryPage() {
  const toast = useToast();
  const [type, setType] = useState<TransactionType | "all">("all");
  const [range, setRange] = useState<Range>("week");
  const [from, setFrom] = useState(toDateInput(addDays(new Date(), -7)));
  const [to, setTo] = useState(toDateInput(new Date()));
  const [items, setItems] = useState<Transaction[]>([]);
  const [total, setTotal] = useState(0);
  const [sums, setSums] = useState({ ventes: 0, depenses: 0 });
  const [page, setPage] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [toDelete, setToDelete] = useState<Transaction | null>(null);
  const [deleting, setDeleting] = useState(false);

  const filters = useCallback((): TransactionFilters => {
    if (range === "all") return { type };
    if (range === "custom") {
      const start = dateInputToDate(from);
      const endDay = dateInputToDate(to);
      return { type, start, end: endDay ? addDays(endDay, 1) : undefined };
    }
    return { type, ...periodRange(range) };
  }, [type, range, from, to]);

  const load = useCallback(
    async (nextPage: number) => {
      setLoading(true);
      setError(null);
      try {
        const res = await store.listTransactions(filters(), nextPage, PAGE_SIZE);
        setItems((prev) => (nextPage === 0 ? res.items : [...prev, ...res.items]));
        setTotal(res.total);
        setSums({ ventes: res.sumVentes, depenses: res.sumDepenses });
        setPage(nextPage);
      } catch (e) {
        setError(errorMessage(e));
      } finally {
        setLoading(false);
      }
    },
    [filters],
  );

  useEffect(() => {
    load(0);
  }, [load]);

  async function confirmDelete() {
    if (!toDelete) return;
    setDeleting(true);
    try {
      await store.deleteTransaction(toDelete.id);
      toast("Transaction supprimée");
      setToDelete(null);
      await load(0);
    } catch (e) {
      toast(errorMessage(e), "error");
    } finally {
      setDeleting(false);
    }
  }

  const solde = sums.ventes - sums.depenses;

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold">Transactions</h1>

      <div className="grid grid-cols-3 gap-1 rounded-btn bg-line/60 p-1" role="tablist" aria-label="Type">
        {(["all", "vente", "depense"] as const).map((t) => (
          <button
            key={t}
            role="tab"
            aria-selected={type === t}
            onClick={() => setType(t)}
            className={cn("h-10 rounded-[10px] text-sm font-semibold", type === t ? "bg-white text-ink shadow-sm" : "text-ink-muted")}
          >
            {t === "all" ? "Tout" : t === "vente" ? "Ventes" : "Dépenses"}
          </button>
        ))}
      </div>

      <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1">
        {(Object.keys(RANGE_LABELS) as Range[]).map((r) => (
          <button
            key={r}
            onClick={() => setRange(r)}
            className={cn(
              "flex h-10 shrink-0 items-center gap-1 rounded-full border px-4 text-sm font-medium",
              range === r ? "border-primary bg-primary-light text-primary-text" : "border-line bg-white text-ink-muted",
            )}
          >
            {r === "custom" && <Calendar size={16} />}
            {RANGE_LABELS[r]}
          </button>
        ))}
      </div>

      {range === "custom" && (
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label htmlFor="from" className="label">Du</label>
            <input id="from" type="date" className="input" value={from} max={to} onChange={(e) => setFrom(e.target.value)} />
          </div>
          <div>
            <label htmlFor="to" className="label">Au</label>
            <input id="to" type="date" className="input" value={to} min={from} onChange={(e) => setTo(e.target.value)} />
          </div>
        </div>
      )}

      {error && (
        <div role="alert" className="card text-base text-danger">
          {error} <button className="font-semibold underline" onClick={() => load(0)}>Réessayer</button>
        </div>
      )}

      {items.length > 0 ? (
        <TransactionList transactions={items} onDelete={setToDelete} />
      ) : (
        !loading && !error && <p className="card text-center text-base text-ink-muted">Aucune transaction pour ces filtres.</p>
      )}

      {loading && (
        <div className="flex justify-center py-4 text-ink-muted">
          <Loader2 className="animate-spin" />
        </div>
      )}

      {!loading && items.length < total && (
        <button className="btn-secondary w-full border border-line bg-white" onClick={() => load(page + 1)}>
          Voir plus ({total - items.length} restantes)
        </button>
      )}

      {/* Total filtré, toujours visible au-dessus de la barre de navigation */}
      <div className="fixed inset-x-0 bottom-16 z-30 border-t border-line bg-white/95 backdrop-blur">
        <div className="mx-auto flex max-w-app items-center justify-between gap-2 px-4 py-2 text-sm">
          <span className="whitespace-nowrap text-ink-muted">Total ({total})</span>
          <span className="flex gap-2 whitespace-nowrap">
            {type !== "depense" && <span className="amount text-primary-dark">+{formatFCFA(sums.ventes, false)}</span>}
            {type !== "vente" && <span className="amount text-secondary-text">−{formatFCFA(sums.depenses, false)}</span>}
            {type === "all" && (
              <span className={cn("amount", solde < 0 ? "text-danger" : "text-ink")}>= {formatFCFA(solde)}</span>
            )}
            {type !== "all" && <span className="text-ink-muted">FCFA</span>}
          </span>
        </div>
      </div>
      <div className="h-10" />

      <ConfirmDialog
        open={!!toDelete}
        title={toDelete ? `${toDelete.type === "vente" ? "Vente" : "Dépense"} de ${formatFCFA(toDelete.amount)}` : ""}
        message={
          toDelete && (
            <>
              {formatDateTime(toDelete.created_at)}
              {toDelete.description && <> · {toDelete.description}</>}
              <br />
              Veux-tu supprimer cette transaction ? C&apos;est définitif.
            </>
          )
        }
        confirmLabel="Supprimer"
        busy={deleting}
        onCancel={() => setToDelete(null)}
        onConfirm={confirmDelete}
      />
    </div>
  );
}
