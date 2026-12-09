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
  onSubmit: (lines: NewTransaction[]) => Promise<void>;
}) {
  const [amount, setAmount] = useState("");
  const [categories, setCategories] = useState<string[]>([]);
  const [splits, setSplits] = useState<Record<string, string>>({});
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
    if (!isSale && categories.length === 0) return setError("Choisis une catégorie");
    let lines: NewTransaction[];
    const desc = description || null;
    if (isSale) {
      lines = [{ type, amount: value, category: null, description: desc }];
    } else if (categories.length === 1) {
      lines = [{ type, amount: value, category: categories[0], description: desc }];
    } else {
      // Répartition : la 1re catégorie choisie reçoit le reste
      const [first, ...others] = categories;
      const parts = others.map((c) => ({ c, amount: parseAmount(splits[c] ?? "") }));
      if (parts.some((p) => p.amount === null)) return setError("Entre le montant de chaque catégorie");
      const rest = value - parts.reduce((s, p) => s + (p.amount ?? 0), 0);
      if (rest < 1) return setError("La répartition dépasse le montant total");
      lines = [
        { type, amount: rest, category: first, description: desc },
        ...parts.map((p) => ({ type, amount: p.amount!, category: p.c, description: desc })),
      ];
    }
    setError(null);
    setSaving(true);
    try {
      await onSubmit(lines);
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
          <p className="label">Catégorie (tu peux en choisir plusieurs)</p>
          <CategoryPicker categories={EXPENSE_CATEGORIES} selected={categories} onToggle={(c) => {
            setCategories((prev) => (prev.includes(c) ? prev.filter((x) => x !== c) : [...prev, c]));
            setError(null);
          }} />
          {categories.length > 1 && <SplitEditor total={parseAmount(amount)} categories={categories} splits={splits} onChange={(c, v) => {
            setSplits((prev) => ({ ...prev, [c]: v }));
            setError(null);
          }} />}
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

function SplitEditor({
  total,
  categories,
  splits,
  onChange,
}: {
  total: number | null;
  categories: string[];
  splits: Record<string, string>;
  onChange: (category: string, value: string) => void;
}) {
  const [first, ...others] = categories;
  const used = others.reduce((s, c) => s + (parseAmount(splits[c] ?? "") ?? 0), 0);
  const rest = total !== null ? total - used : null;
  const cat = (id: string) => EXPENSE_CATEGORIES.find((c) => c.id === id)!;

  return (
    <div className="mt-3 space-y-2 rounded-btn bg-secondary-light/50 p-3">
      <p className="text-sm font-semibold text-secondary-text">Répartition du montant</p>
      {others.map((id) => (
        <div key={id} className="flex items-center gap-2">
          <label htmlFor={`split-${id}`} className="flex flex-1 items-center gap-2 text-base">
            <span aria-hidden>{cat(id).emoji}</span> {cat(id).label}
          </label>
          <input
            id={`split-${id}`}
            inputMode="numeric"
            placeholder="0"
            value={splits[id] ?? ""}
            onChange={(e) => onChange(id, e.target.value.replace(/[^\d\s]/g, ""))}
            className="input h-11 w-32 text-right font-semibold tabular-nums"
          />
        </div>
      ))}
      <div className="flex items-center gap-2 border-t border-secondary/30 pt-2">
        <span className="flex flex-1 items-center gap-2 text-base">
          <span aria-hidden>{cat(first).emoji}</span>
          <span className="leading-tight">
            {cat(first).label}
            <span className="block text-sm text-ink-muted">le reste</span>
          </span>
        </span>
        <span className={cn("amount w-32 whitespace-nowrap pr-4 text-right", rest !== null && rest < 1 ? "text-danger" : "text-ink")}>
          {rest === null ? "—" : formatFCFA(rest, false)}
        </span>
      </div>
    </div>
  );
}
