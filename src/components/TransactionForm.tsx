"use client";

import { useEffect, useRef, useState } from "react";
import { Loader2, TrendingDown, TrendingUp } from "lucide-react";
import type { NewTransaction, TransactionType } from "@/types";
import { CategoryPicker } from "@/components/CategoryPicker";
import { EXPENSE_CATEGORIES, cn, formatFCFA, parseAmount } from "@/lib/utils";

const QUICK_AMOUNTS = [500, 1000, 2000, 5000];

export function TransactionForm({
  type,
  onTypeChange,
  onSubmit,
}: {
  type: TransactionType;
  onTypeChange: (t: TransactionType) => void;
  onSubmit: (t: NewTransaction) => Promise<void>;
}) {
  const [amount, setAmount] = useState("");
  const [category, setCategory] = useState<string | null>(null);
  const [description, setDescription] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const amountRef = useRef<HTMLInputElement>(null);
  const isSale = type === "vente";

  useEffect(() => {
    amountRef.current?.focus();
    setError(null);
  }, [type]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const value = parseAmount(amount);
    if (value === null) return setError("Entre un montant valide");
    if (!isSale && !category) return setError("Choisis une catégorie");
    setError(null);
    setSaving(true);
    try {
      await onSubmit({ type, amount: value, category: isSale ? null : category, description: description || null });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Une erreur est survenue. Réessaie.");
      setSaving(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-5" noValidate>
      <div className="grid grid-cols-2 gap-2" role="radiogroup" aria-label="Type de transaction">
        <button
          type="button"
          role="radio"
          aria-checked={isSale}
          onClick={() => onTypeChange("vente")}
          className={cn(
            "flex h-14 items-center justify-center gap-2 rounded-btn border-2 text-base font-semibold transition-colors",
            isSale ? "border-primary bg-primary text-white" : "border-line bg-white text-ink-muted",
          )}
        >
          <TrendingUp size={22} /> Vente
        </button>
        <button
          type="button"
          role="radio"
          aria-checked={!isSale}
          onClick={() => onTypeChange("depense")}
          className={cn(
            "flex h-14 items-center justify-center gap-2 rounded-btn border-2 text-base font-semibold transition-colors",
            !isSale ? "border-secondary bg-secondary text-white" : "border-line bg-white text-ink-muted",
          )}
        >
          <TrendingDown size={22} /> Dépense
        </button>
      </div>

      <div>
        <label htmlFor="amount" className="label">
          Montant (FCFA)
        </label>
        <div className="relative">
          <input
            ref={amountRef}
            id="amount"
            inputMode="numeric"
            pattern="[0-9 ]*"
            autoComplete="off"
            placeholder="Ex : 2 500"
            value={amount}
            onChange={(e) => {
              setAmount(e.target.value.replace(/[^\d\s]/g, ""));
              setError(null);
            }}
            className={cn("input h-16 pr-20 text-[2rem] font-bold tabular-nums", error === "Entre un montant valide" && "border-danger")}
            aria-invalid={error === "Entre un montant valide"}
          />
          <span className="pointer-events-none absolute right-4 top-1/2 -translate-y-1/2 text-base font-semibold text-ink-muted">FCFA</span>
        </div>
        <div className="mt-2 flex flex-wrap gap-2">
          {QUICK_AMOUNTS.map((v) => (
            <button
              key={v}
              type="button"
              onClick={() => {
                setAmount(String(v));
                setError(null);
              }}
              className="h-10 rounded-full border border-line bg-white px-3 text-sm font-medium text-ink-muted hover:border-primary"
            >
              {formatFCFA(v, false)}
            </button>
          ))}
        </div>
      </div>

      {!isSale && (
        <div>
          <p className="label">Catégorie</p>
          <CategoryPicker categories={EXPENSE_CATEGORIES} value={category} onSelect={(c) => {
            setCategory(c);
            setError(null);
          }} />
        </div>
      )}

      <div>
        <label htmlFor="description" className="label">
          Description (facultatif)
        </label>
        <input
          id="description"
          className="input"
          maxLength={120}
          placeholder={isSale ? "Ex : vente du matin" : "Ex : 50 plantains chez Mami Rose"}
          value={description}
          onChange={(e) => setDescription(e.target.value)}
        />
      </div>

      {error && (
        <p role="alert" className="rounded-btn bg-red-50 px-4 py-3 text-base font-semibold text-danger">
          {error}
        </p>
      )}

      <button type="submit" disabled={saving} className={cn("w-full", isSale ? "btn-primary" : "btn bg-secondary text-white hover:bg-secondary-dark")}>
        {saving && <Loader2 size={20} className="animate-spin" />}
        {saving ? "Enregistrement…" : isSale ? "Enregistrer la vente" : "Enregistrer la dépense"}
      </button>
    </form>
  );
}
