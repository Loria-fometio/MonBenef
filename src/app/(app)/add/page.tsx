"use client";

import { Suspense, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import type { NewTransaction, TransactionType } from "@/types";
import { TransactionForm } from "@/components/TransactionForm";
import { useToast } from "@/components/Providers";
import { errorMessage, store } from "@/lib/store";
import { PERIOD_BUDGET_LABELS, budgetLevel, budgetProgress, formatFCFA, periodRange } from "@/lib/utils";

function AddTransaction() {
  const router = useRouter();
  const params = useSearchParams();
  const toast = useToast();
  const [type, setType] = useState<TransactionType>(params.get("type") === "depense" ? "depense" : "vente");

  async function save(lines: NewTransaction[]) {
    const t = lines[0];
    const total = lines.reduce((s, l) => s + l.amount, 0);
    try {
      await store.addTransactions(lines);
    } catch (e) {
      throw new Error(errorMessage(e));
    }
    toast(
      `✅ ${t.type === "vente" ? "Vente" : "Dépense"} de ${formatFCFA(total)} enregistrée` +
        (lines.length > 1 ? ` (${lines.length} catégories)` : ""),
    );

    if (t.type === "depense") {
      // Vérifie les budgets : alerte à 80 %, dépassement à 100 %
      try {
        const budgets = await store.getBudgets();
        for (const b of budgets) {
          const { start, end } = periodRange(b.period);
          const s = await store.getSummary(start, end);
          const level = budgetLevel(budgetProgress(s.total_depenses, b.amount));
          if (level === "over") toast(`${PERIOD_BUDGET_LABELS[b.period]} dépassé !`, "error");
          else if (level === "warning") toast("Attention, tu approches de ton budget !", "warning");
        }
      } catch {
        /* l'alerte budget est secondaire : on n'empêche pas la suite */
      }
    }
    router.replace("/dashboard");
  }

  return (
    <div className="space-y-5">
      <header className="flex items-center gap-2">
        <button onClick={() => router.back()} aria-label="Retour" className="-ml-2 flex h-10 w-10 items-center justify-center rounded-full hover:bg-line/60">
          <ArrowLeft size={24} />
        </button>
        <h1 className="text-2xl font-bold">Nouvelle transaction</h1>
      </header>
      <div className="card p-5">
        <TransactionForm type={type} onTypeChange={setType} onSubmit={save} />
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
