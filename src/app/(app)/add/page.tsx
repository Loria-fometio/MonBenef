"use client";


import { t as tr } from "@/i18n";
import { Suspense, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { ArrowLeft, Loader2 } from "lucide-react";
import type { CustomerBalance, OpType, Transaction } from "@/types";
import { TransactionForm, type FormResult } from "@/components/TransactionForm";
import { useToast } from "@/components/Providers";
import { errorMessage, store } from "@/lib/store";
import { OPS } from "@/lib/ops";
import { PERIOD_BUDGET_LABELS, budgetLevel, budgetProgress, formatFCFA, periodRange } from "@/lib/utils";

function AddTransaction() {
  const router = useRouter();
  const params = useSearchParams();
  const toast = useToast();
  const editId = params.get("id");
  const typeParam = params.get("type") as OpType | null;
  const initialType: OpType = typeParam && OPS[typeParam] ? typeParam : "vente";
  const [customers, setCustomers] = useState<CustomerBalance[]>([]);
  const [editing, setEditing] = useState<Transaction | null>(null);
  const [loading, setLoading] = useState(!!editId);

  useEffect(() => {
    store.listCustomers().then(setCustomers).catch(() => setCustomers([]));
    if (editId) {
      store
        .getTransaction(editId)
        .then((t) => {
          if (!t) {
            toast(tr("Opération introuvable"), "error");
            router.replace("/history");
          } else setEditing(t);
        })
        .catch((e) => toast(errorMessage(e), "error"))
        .finally(() => setLoading(false));
    }
  }, [editId, router, toast]);

  async function checkBudgets() {
    try {
      const budgets = await store.getBudgets();
      for (const b of budgets) {
        const { start, end } = periodRange(b.period);
        const s = await store.getSummary(start, end);
        const level = budgetLevel(budgetProgress(s.charges + s.achatsStock, b.amount));
        if (level === "over") toast(tr("{budget} dépassé !", { budget: PERIOD_BUDGET_LABELS[b.period] }), "error");
        else if (level === "warning") toast(tr("Attention, tu approches de ton budget !"), "warning");
      }
    } catch {
      /* l'alerte budget est secondaire */
    }
  }

  async function save({ lines, newCustomer }: FormResult) {
    try {
      if (newCustomer) {
        const c = await store.addCustomer(newCustomer.name, newCustomer.phone);
        lines = lines.map((l) => ({ ...l, customer_id: c.id }));
      }
      await store.addTransactions(lines);
    } catch (e) {
      throw new Error(errorMessage(e));
    }
    const t = lines[0];
    const total = lines.reduce((s, l) => s + l.amount, 0);
    toast(
      tr("C'est noté : {op} de {montant}", { op: OPS[t.type].label.toLowerCase(), montant: formatFCFA(total) }) +
        (lines.length > 1 ? tr(" ({n} catégories)", { n: lines.length }) : ""),
    );
    if (OPS[t.type].profit < 0) await checkBudgets();
    router.replace("/dashboard");
  }

  return (
    <div className="space-y-5">
      <header className="flex items-center gap-2">
        <button onClick={() => router.back()} aria-label={tr("Retour")} className="-ml-2 flex h-10 w-10 items-center justify-center rounded-full hover:bg-line/60">
          <ArrowLeft size={24} />
        </button>
        <h1 className="text-2xl font-bold">{editId ? tr("Modifier l'opération") : tr("Nouvelle opération")}</h1>
      </header>
      <div className="card p-5">
        {loading ? (
          <div className="flex justify-center py-8 text-ink-muted">
            <Loader2 className="animate-spin" />
          </div>
        ) : (
          <TransactionForm
            key={editing?.id ?? initialType}
            initialType={initialType}
            openOthers={params.get("type") === "autre"}
            editing={editing}
            customers={customers}
            onSubmit={save}
            onUpdate={async (patch) => {
              try {
                await store.updateTransaction(editing!.id, patch);
              } catch (e) {
                throw new Error(errorMessage(e));
              }
              toast(tr("Opération modifiée"));
              router.back();
            }}
          />
        )}
      </div>
    </div>
  );
}

export default function AddPage() {
  return (
    <Suspense>
      <AddTransaction />
    </Suspense>
  );
}
