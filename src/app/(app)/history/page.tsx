"use client";


import { t, i18nRecord } from "@/i18n";
import { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Calendar, Loader2, Pencil, Trash2 } from "lucide-react";
import type { OpType, Summary, Transaction, TransactionFilters } from "@/types";
import { TransactionList } from "@/components/TransactionList";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import { useToast } from "@/components/Providers";
import { errorMessage, store } from "@/lib/store";
import { OPS, OUT_TYPES, SALE_TYPES, emptySummary, walletLabel } from "@/lib/ops";
import { addDays, txCategoryLabel, cn, dateInputToDate, formatDateTime, formatFCFA, periodRange, toDateInput } from "@/lib/utils";

const PAGE_SIZE = 20;
type Range = "all" | "day" | "week" | "month" | "custom";
type Kind = "all" | "ventes" | "depenses" | "autres";

const RANGE_LABELS: Record<Range, string> = i18nRecord({ all: "Tout", day: "Aujourd'hui", week: "Semaine", month: "Mois", custom: "Dates" });
const KIND_LABELS: Record<Kind, string> = i18nRecord({ all: "Tout", ventes: "Ventes", depenses: "Dépenses", autres: "Autres" });
const ALL_TYPES = Object.keys(OPS) as OpType[];
const KIND_TYPES: Record<Kind, OpType[]> = {
  all: [],
  ventes: SALE_TYPES,
  depenses: OUT_TYPES,
  autres: ALL_TYPES.filter((t) => !SALE_TYPES.includes(t) && !OUT_TYPES.includes(t)),
};

export default function HistoryPage() {
  const toast = useToast();
  const router = useRouter();
  const [kind, setKind] = useState<Kind>("all");
  const [range, setRange] = useState<Range>("week");
  const [from, setFrom] = useState(toDateInput(addDays(new Date(), -7)));
  const [to, setTo] = useState(toDateInput(new Date()));
  const [items, setItems] = useState<Transaction[]>([]);
  const [total, setTotal] = useState(0);
  const [summary, setSummary] = useState<Summary>(emptySummary());
  const [names, setNames] = useState<Record<string, string>>({});
  const [page, setPage] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selected, setSelected] = useState<Transaction | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const filters = useMemo((): TransactionFilters => {
    const types = KIND_TYPES[kind];
    if (range === "all") return { types };
    if (range === "custom") {
      const start = dateInputToDate(from);
      const endDay = dateInputToDate(to);
      return { types, start, end: endDay ? addDays(endDay, 1) : undefined };
    }
    return { types, ...periodRange(range) };
  }, [kind, range, from, to]);

  const load = useCallback(
    async (nextPage: number) => {
      setLoading(true);
      setError(null);
      try {
        const res = await store.listTransactions(filters, nextPage, PAGE_SIZE);
        setItems((prev) => (nextPage === 0 ? res.items : [...prev, ...res.items]));
        setTotal(res.total);
        setSummary(res.summary);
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

  useEffect(() => {
    store
      .listCustomers()
      .then((cs) => setNames(Object.fromEntries(cs.map((c) => [c.id, c.name]))))
      .catch(() => {});
  }, []);

  async function doDelete() {
    if (!selected) return;
    setDeleting(true);
    try {
      await store.deleteTransaction(selected.id);
      toast(t("Opération supprimée"));
      setSelected(null);
      setConfirmDelete(false);
      await load(0);
    } catch (e) {
      toast(errorMessage(e), "error");
    } finally {
      setDeleting(false);
    }
  }

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold">{t("Opérations")}</h1>

      <div className="grid grid-cols-4 gap-1 rounded-btn bg-line/60 p-1" role="tablist" aria-label={t("Type")}>
        {(Object.keys(KIND_LABELS) as Kind[]).map((k) => (
          <button
            key={k}
            role="tab"
            aria-selected={kind === k}
            onClick={() => setKind(k)}
            className={cn("h-10 rounded-[10px] text-sm font-semibold", kind === k ? "bg-white text-ink shadow-sm" : "text-ink-muted")}
          >
            {KIND_LABELS[k]}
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
            <label htmlFor="from" className="label">{t("Du")}</label>
            <input id="from" type="date" className="input" value={from} max={to} onChange={(e) => setFrom(e.target.value)} />
          </div>
          <div>
            <label htmlFor="to" className="label">{t("Au")}</label>
            <input id="to" type="date" className="input" value={to} min={from} onChange={(e) => setTo(e.target.value)} />
          </div>
        </div>
      )}

      {error && (
        <div role="alert" className="card text-base text-danger">
          {error} <button className="font-semibold underline" onClick={() => load(0)}>{t("Réessayer")}</button>
        </div>
      )}

      {items.length > 0 ? (
        <TransactionList transactions={items} customerNames={names} onSelect={setSelected} />
      ) : (
        !loading && !error && <p className="card text-center text-base text-ink-muted">{t("Aucune opération pour ces filtres.")}</p>
      )}

      {loading && (
        <div className="flex justify-center py-4 text-ink-muted">
          <Loader2 className="animate-spin" />
        </div>
      )}

      {!loading && items.length < total && (
        <button className="btn-secondary w-full border border-line bg-white" onClick={() => load(page + 1)}>
          {t("Voir plus (")}{total - items.length} restantes)
        </button>
      )}

      {/* Totaux filtrés, toujours visibles au-dessus de la barre de navigation */}
      <div className="fixed inset-x-0 bottom-16 z-30 border-t border-line bg-white/95 backdrop-blur">
        <div className="mx-auto flex max-w-app items-center justify-between gap-2 px-4 py-2 text-sm">
          <span className="whitespace-nowrap text-ink-muted">{t("Total (")}{total})</span>
          <span className="flex gap-2 whitespace-nowrap">
            {kind !== "autres" && kind !== "depenses" && <span className="amount text-primary-dark">+{formatFCFA(summary.ventes, false)}</span>}
            {kind !== "autres" && kind !== "ventes" && <span className="amount text-secondary-text">−{formatFCFA(summary.charges + summary.achatsStock, false)}</span>}
            {kind === "all" && <span className={cn("amount", summary.benefice < 0 ? "text-danger" : "text-ink")}>= {formatFCFA(summary.benefice)}</span>}
            {kind === "autres" && (
              <span className="amount text-ink">
                {t("entrées")} {formatFCFA(summary.entrees, false)} {t("· sorties")} {formatFCFA(summary.sorties, false)}
              </span>
            )}
            {(kind === "ventes" || kind === "depenses") && <span className="text-ink-muted">FCFA</span>}
          </span>
        </div>
      </div>
      <div className="h-10" />

      {/* Fiche d'une opération : modifier ou supprimer */}
      {selected && !confirmDelete && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 p-4 sm:items-center" onClick={() => setSelected(null)}>
          <div role="dialog" aria-modal="true" aria-labelledby="op-title" className="w-full max-w-app space-y-4 rounded-card bg-white p-5 shadow-xl" onClick={(e) => e.stopPropagation()}>
            <div>
              <p className="text-sm text-ink-muted">{OPS[selected.type].label}</p>
              <h2 id="op-title" className="amount text-2xl">{formatFCFA(selected.amount)}</h2>
              <p className="mt-1 text-base text-ink-muted">
                {formatDateTime(selected.occurred_at)}
                {selected.category && <> · {txCategoryLabel(selected)}</>}
                {selected.customer_id && names[selected.customer_id] && <> · {names[selected.customer_id]}</>}
                {selected.wallet && (
                  <>
                    {" "}· {walletLabel(selected.wallet)}
                    {selected.to_wallet && <> → {walletLabel(selected.to_wallet)}</>}
                  </>
                )}
              </p>
              {selected.description && <p className="mt-1 text-base">{selected.description}</p>}
            </div>
            <div className="grid grid-cols-2 gap-3">
              <button className="btn border border-danger/30 bg-white text-danger" onClick={() => setConfirmDelete(true)}>
                <Trash2 size={18} /> {t("Supprimer")}
              </button>
              <button className="btn-primary" onClick={() => router.push(`/add?id=${selected.id}`)}>
                <Pencil size={18} /> {t("Modifier")}
              </button>
            </div>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={!!selected && confirmDelete}
        title={t("Supprimer cette opération ?")}
        message={selected && <>{OPS[selected.type].label} · <strong className="text-ink">{formatFCFA(selected.amount)}</strong>{t(". C'est définitif.")}</>}
        confirmLabel={t("Supprimer")}
        busy={deleting}
        onCancel={() => setConfirmDelete(false)}
        onConfirm={doDelete}
      />
    </div>
  );
}
