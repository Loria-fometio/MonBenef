"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { ChevronDown, Loader2, MessageCircle, TrendingDown, TrendingUp, UserPlus } from "lucide-react";
import type { CustomerBalance, NewTransaction, OpType, Transaction, TransactionPatch, Wallet } from "@/types";
import { CategoryPicker } from "@/components/CategoryPicker";
import { CategoryIcon, OP_ICONS, TONE_CLASSES } from "@/components/icons";
import { Chips } from "@/components/Chips";
import { OPS, OTHER_OPS, WALLETS, usesWallet } from "@/lib/ops";
import { EXPENSE_CATEGORIES, addDays, cn, dateInputToDate, formatFCFA, occurredAt, parseAmount, startOfDay, toDateInput } from "@/lib/utils";

const QUICK_AMOUNTS = [500, 1000, 2000, 5000];
type DayChoice = "today" | "yesterday" | "other";

export interface FormResult {
  lines: NewTransaction[];
  newCustomer?: { name: string; phone: string | null };
}

export function TransactionForm({
  initialType,
  openOthers = false,
  editing,
  customers,
  onSubmit,
  onUpdate,
}: {
  initialType: OpType;
  openOthers?: boolean;
  editing?: Transaction | null;
  customers: CustomerBalance[];
  onSubmit: (result: FormResult) => Promise<void>;
  onUpdate?: (patch: TransactionPatch) => Promise<void>;
}) {
  const [type, setType] = useState<OpType>(editing?.type ?? initialType);
  const [showOthers, setShowOthers] = useState(openOthers);
  const [amount, setAmount] = useState(editing ? String(editing.amount) : "");
  const [categories, setCategories] = useState<string[]>(editing?.category ? [editing.category] : []);
  const [splits, setSplits] = useState<Record<string, string>>({});
  const [otherDetail, setOtherDetail] = useState(editing?.category_detail ?? "");
  const [description, setDescription] = useState(editing?.description ?? "");
  const [wallet, setWallet] = useState<Wallet>(editing?.wallet ?? "especes");
  const [toWallet, setToWallet] = useState<Wallet>(editing?.to_wallet ?? (editing?.wallet === "especes" ? "momo" : "especes"));
  const [customerId, setCustomerId] = useState<string | null>(editing?.customer_id ?? null);
  const [newCustomer, setNewCustomer] = useState<{ name: string; phone: string } | null>(null);
  const initialDay = useMemo<DayChoice>(() => {
    if (!editing) return "today";
    const d = startOfDay(new Date(editing.occurred_at)).getTime();
    if (d === startOfDay(new Date()).getTime()) return "today";
    if (d === addDays(startOfDay(new Date()), -1).getTime()) return "yesterday";
    return "other";
  }, [editing]);
  const [day, setDay] = useState<DayChoice>(initialDay);
  const [otherDate, setOtherDate] = useState(toDateInput(editing ? new Date(editing.occurred_at) : addDays(new Date(), -2)));
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const amountRef = useRef<HTMLInputElement>(null);

  const op = OPS[type];
  const isEdit = !!editing;
  const isOther = op.group === "autre";
  const customer = customers.find((c) => c.id === customerId);

  useEffect(() => {
    if (!isEdit) amountRef.current?.focus();
    setError(null);
  }, [type, isEdit]);

  const clearError = () => setError(null);

  function chooseType(t: OpType) {
    setType(t);
    setShowOthers(false);
    if (t === "transfert" && toWallet === wallet) setToWallet(wallet === "especes" ? "momo" : "especes");
  }

  function selectedDate(): Date | null {
    if (day === "today") return new Date();
    if (day === "yesterday") return addDays(new Date(), -1);
    return dateInputToDate(otherDate) ?? null;
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const value = parseAmount(amount);
    if (value === null) return setError("Entre un montant valide");
    if (op.categories && categories.length === 0) return setError("Choisis une catégorie");
    const hasOther = !!op.categories && categories.includes("autre");
    if (hasOther && !otherDetail.trim()) return setError("Précise la catégorie « Autre » (ex : réparation, cadeau…)");
    const detailFor = (c: string | null | undefined) => (c === "autre" ? otherDetail.trim() : null);
    if (op.needsCustomer && !customerId && !newCustomer?.name.trim()) return setError("Choisis le client");
    if (type === "transfert" && wallet === toWallet) return setError("Choisis deux poches différentes");
    const date = selectedDate();
    if (!date) return setError("Choisis une date valide");
    if (startOfDay(date) > startOfDay(new Date())) return setError("La date ne peut pas être dans le futur");
    const sameDayAsBefore = isEdit && startOfDay(date).getTime() === startOfDay(new Date(editing!.occurred_at)).getTime();
    const when = sameDayAsBefore ? editing!.occurred_at : day === "today" && !isEdit ? undefined : occurredAt(date);

    const base = {
      type,
      description: description || null,
      wallet: usesWallet(type) ? wallet : null,
      to_wallet: type === "transfert" ? toWallet : null,
      customer_id: op.needsCustomer ? customerId : null,
      occurred_at: when,
    };

    let lines: NewTransaction[];
    if (!op.categories || categories.length === 1) {
      const c = op.categories ? categories[0] : null;
      lines = [{ ...base, amount: value, category: c, category_detail: detailFor(c) }];
    } else {
      // Répartition : la 1re catégorie choisie reçoit le reste
      const [first, ...others] = categories;
      const parts = others.map((c) => ({ c, amount: parseAmount(splits[c] ?? "") }));
      if (parts.some((p) => p.amount === null)) return setError("Entre le montant de chaque catégorie");
      const rest = value - parts.reduce((s, p) => s + (p.amount ?? 0), 0);
      if (rest < 1) return setError("La répartition dépasse le montant total");
      lines = [
        { ...base, amount: rest, category: first, category_detail: detailFor(first) },
        ...parts.map((p) => ({ ...base, amount: p.amount!, category: p.c, category_detail: detailFor(p.c) })),
      ];
    }

    setError(null);
    setSaving(true);
    try {
      if (isEdit && onUpdate) {
        const l = lines[0];
        await onUpdate({
          amount: l.amount,
          category: l.category,
          category_detail: l.category_detail ?? null,
          description: l.description,
          wallet: l.wallet,
          to_wallet: l.to_wallet,
          customer_id: l.customer_id,
          occurred_at: when ?? new Date().toISOString(),
        });
      } else {
        await onSubmit({
          lines,
          newCustomer: op.needsCustomer && !customerId && newCustomer ? { name: newCustomer.name, phone: newCustomer.phone || null } : undefined,
        });
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Une erreur est survenue. Réessaie.");
      setSaving(false);
    }
  }

  const OtherIcon = isOther ? OP_ICONS[type] : ChevronDown;
  const submitTone = op.profit > 0 ? "btn-primary" : op.profit < 0 ? "btn bg-secondary text-white hover:bg-secondary-dark" : "btn bg-accent text-white hover:bg-blue-600";
  const walletLabelText = type === "transfert" ? "De" : op.cash > 0 ? "Argent reçu en" : "Argent sorti de";

  return (
    <form onSubmit={handleSubmit} className="space-y-5" noValidate>
      {/* ---- Type d'opération ---- */}
      {!isEdit ? (
        <div className="space-y-2">
          <div className="grid grid-cols-3 gap-2" role="radiogroup" aria-label="Type d'opération">
            <TypeButton active={type === "vente"} tone="bg-primary border-primary" onClick={() => chooseType("vente")}>
              <TrendingUp size={20} /> Vente
            </TypeButton>
            <TypeButton active={type === "depense"} tone="bg-secondary border-secondary" onClick={() => chooseType("depense")}>
              <TrendingDown size={20} /> Dépense
            </TypeButton>
            <TypeButton active={isOther} tone="bg-accent border-accent" onClick={() => setShowOthers((s) => !s)} expanded={showOthers}>
              <OtherIcon size={20} /> {isOther ? op.short : "Autre"}
            </TypeButton>
          </div>
          {showOthers && (
            <div className="grid grid-cols-2 gap-2 rounded-card bg-app p-2">
              {OTHER_OPS.map((t) => {
                const Icon = OP_ICONS[t];
                return (
                  <button
                    key={t}
                    type="button"
                    onClick={() => chooseType(t)}
                    className={cn(
                      "flex min-h-12 items-center gap-2 rounded-btn border bg-white px-3 py-2 text-left text-sm font-medium",
                      t === type ? "border-accent" : "border-line",
                    )}
                  >
                    <span className={cn("flex h-8 w-8 shrink-0 items-center justify-center rounded-full", TONE_CLASSES[OPS[t].tone])}>
                      <Icon size={16} />
                    </span>
                    <span className="leading-tight">{OPS[t].label}</span>
                  </button>
                );
              })}
            </div>
          )}
          {type !== "vente" && type !== "depense" && !showOthers && (
            <p className="rounded-btn bg-accent/5 px-3 py-2 text-sm text-ink-muted">
              <span className="font-semibold text-ink">{op.label}</span> : {op.help}
            </p>
          )}
        </div>
      ) : (
        <p className="flex items-center gap-2 text-base font-semibold">
          {(() => {
            const Icon = OP_ICONS[type];
            return (
              <span className={cn("flex h-8 w-8 items-center justify-center rounded-full", TONE_CLASSES[op.tone])}>
                <Icon size={16} />
              </span>
            );
          })()}
          {op.label}
        </p>
      )}

      {/* ---- Client (crédit) ---- */}
      {op.needsCustomer && (
        <div>
          <p className="label">Client</p>
          <div className="flex flex-wrap gap-2">
            {customers
              .filter((c) => type !== "remboursement_client" || c.owed > 0 || c.id === customerId)
              .map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => {
                    setCustomerId(c.id);
                    setNewCustomer(null);
                    clearError();
                  }}
                  className={cn(
                    "flex h-10 items-center gap-1.5 rounded-full border px-3 text-sm font-medium",
                    customerId === c.id ? "border-primary bg-primary-light text-primary-text" : "border-line bg-white text-ink",
                  )}
                >
                  {c.name}
                  {c.owed > 0 && <span className="text-xs text-ink-muted">{formatFCFA(c.owed, false)}</span>}
                </button>
              ))}
            {type === "vente_credit" && (
              <button
                type="button"
                onClick={() => {
                  setCustomerId(null);
                  setNewCustomer({ name: "", phone: "" });
                }}
                className={cn(
                  "flex h-10 items-center gap-1.5 rounded-full border border-dashed px-3 text-sm font-medium",
                  newCustomer ? "border-primary text-primary-dark" : "border-line text-ink-muted",
                )}
              >
                <UserPlus size={16} /> Nouveau client
              </button>
            )}
          </div>
          {type === "remboursement_client" && customers.every((c) => c.owed <= 0) && (
            <p className="mt-2 text-sm text-ink-muted">Personne ne te doit d&apos;argent pour l&apos;instant.</p>
          )}
          {newCustomer && (
            <div className="mt-3 grid grid-cols-2 gap-2">
              <input
                className="input"
                placeholder="Nom"
                aria-label="Nom du client"
                value={newCustomer.name}
                onChange={(e) => {
                  setNewCustomer({ ...newCustomer, name: e.target.value });
                  clearError();
                }}
              />
              <input
                className="input"
                placeholder="Téléphone (facultatif)"
                aria-label="Téléphone du client"
                inputMode="tel"
                value={newCustomer.phone}
                onChange={(e) => setNewCustomer({ ...newCustomer, phone: e.target.value })}
              />
            </div>
          )}
          {customer && customer.owed > 0 && (
            <p className="mt-2 flex items-center gap-1 text-sm text-ink-muted">
              <MessageCircle size={16} /> {customer.name} doit encore <span className="amount text-ink">{formatFCFA(customer.owed)}</span>
            </p>
          )}
        </div>
      )}

      {/* ---- Montant ---- */}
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
              clearError();
            }}
            className={cn("input h-16 pr-20 text-[2rem] font-bold tabular-nums", error === "Entre un montant valide" && "border-danger")}
            aria-invalid={error === "Entre un montant valide"}
          />
          <span className="pointer-events-none absolute right-4 top-1/2 -translate-y-1/2 text-base font-semibold text-ink-muted">FCFA</span>
        </div>
        <div className="mt-2 flex flex-wrap gap-2">
          {type === "remboursement_client" && customer && customer.owed > 0 && (
            <QuickChip onClick={() => setAmount(String(customer.owed))}>Tout : {formatFCFA(customer.owed, false)}</QuickChip>
          )}
          {QUICK_AMOUNTS.map((v) => (
            <QuickChip
              key={v}
              onClick={() => {
                setAmount(String(v));
                clearError();
              }}
            >
              {formatFCFA(v, false)}
            </QuickChip>
          ))}
        </div>
      </div>

      {/* ---- Catégories (dépense) ---- */}
      {op.categories && (
        <div>
          <p className="label">{isEdit ? "Catégorie" : "Catégorie (tu peux en choisir plusieurs)"}</p>
          <CategoryPicker
            categories={EXPENSE_CATEGORIES}
            selected={categories}
            single={isEdit}
            onToggle={(c) => {
              setCategories((prev) => (isEdit ? [c] : prev.includes(c) ? prev.filter((x) => x !== c) : [...prev, c]));
              clearError();
            }}
          />
          {categories.includes("autre") && (
            <div className="mt-3">
              <label htmlFor="other-detail" className="label">
                C&apos;est quoi, « Autre » ? <span className="text-danger">*</span>
              </label>
              <input
                id="other-detail"
                className="input"
                maxLength={40}
                required
                placeholder="Ex : réparation de la balance, cadeau client"
                value={otherDetail}
                onChange={(e) => {
                  setOtherDetail(e.target.value);
                  clearError();
                }}
              />
            </div>
          )}
          {categories.length > 1 && (
            <SplitEditor
              total={parseAmount(amount)}
              categories={categories}
              splits={splits}
              otherDetail={otherDetail}
              onChange={(c, v) => {
                setSplits((prev) => ({ ...prev, [c]: v }));
                clearError();
              }}
            />
          )}
        </div>
      )}

      {/* ---- Poche ---- */}
      {usesWallet(type) && (
        <div className="space-y-3">
          <div>
            <p className="label">{walletLabelText}</p>
            <Chips label={walletLabelText} options={WALLETS.map((w) => ({ id: w.id, label: <WalletDot color={w.color} text={w.short} /> }))} value={wallet} onChange={setWallet} />
          </div>
          {type === "transfert" && (
            <div>
              <p className="label">Vers</p>
              <Chips label="Vers" options={WALLETS.map((w) => ({ id: w.id, label: <WalletDot color={w.color} text={w.short} /> }))} value={toWallet} onChange={setToWallet} />
            </div>
          )}
        </div>
      )}

      {/* ---- Date ---- */}
      <div>
        <p className="label">Date</p>
        <Chips
          label="Date"
          options={[
            { id: "today", label: "Aujourd'hui" },
            { id: "yesterday", label: "Hier" },
            { id: "other", label: "Autre date" },
          ]}
          value={day}
          onChange={(d) => {
            setDay(d);
            clearError();
          }}
        />
        {day === "other" && (
          <input
            type="date"
            aria-label="Date de l'opération"
            className="input mt-2"
            value={otherDate}
            max={toDateInput(new Date())}
            onChange={(e) => setOtherDate(e.target.value)}
          />
        )}
      </div>

      {/* ---- Description ---- */}
      <div>
        <label htmlFor="description" className="label">
          Description (facultatif)
        </label>
        <input
          id="description"
          className="input"
          maxLength={120}
          placeholder={type === "vente" ? "Ex : vente du matin" : type === "depense" ? "Ex : 50 plantains chez Mami Rose" : "Ex : " + op.label.toLowerCase()}
          value={description}
          onChange={(e) => setDescription(e.target.value)}
        />
      </div>

      {error && (
        <p role="alert" className="rounded-btn bg-red-50 px-4 py-3 text-base font-semibold text-danger">
          {error}
        </p>
      )}

      <button type="submit" disabled={saving} className={cn("w-full", submitTone)}>
        {saving && <Loader2 size={20} className="animate-spin" />}
        {saving ? "Enregistrement…" : isEdit ? "Enregistrer les modifications" : `Enregistrer ${type === "vente" ? "la vente" : type === "depense" ? "la dépense" : ""}`.trim()}
      </button>
    </form>
  );
}

function TypeButton({
  active,
  tone,
  onClick,
  children,
  expanded,
}: {
  active: boolean;
  tone: string;
  onClick: () => void;
  children: React.ReactNode;
  expanded?: boolean;
}) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={active}
      aria-expanded={expanded}
      onClick={onClick}
      className={cn(
        "flex h-14 items-center justify-center gap-1.5 rounded-btn border-2 px-1 text-base font-semibold transition-colors",
        active ? `${tone} text-white` : "border-line bg-white text-ink-muted",
      )}
    >
      {children}
    </button>
  );
}

function QuickChip({ onClick, children }: { onClick: () => void; children: React.ReactNode }) {
  return (
    <button type="button" onClick={onClick} className="h-10 rounded-full border border-line bg-white px-3 text-sm font-medium text-ink-muted hover:border-primary">
      {children}
    </button>
  );
}

function WalletDot({ color, text }: { color: string; text: string }) {
  return (
    <>
      <span className="h-2.5 w-2.5 rounded-full" style={{ background: color }} aria-hidden /> {text}
    </>
  );
}

function SplitEditor({
  total,
  categories,
  splits,
  otherDetail,
  onChange,
}: {
  total: number | null;
  categories: string[];
  splits: Record<string, string>;
  otherDetail: string;
  onChange: (category: string, value: string) => void;
}) {
  const [first, ...others] = categories;
  const used = others.reduce((s, c) => s + (parseAmount(splits[c] ?? "") ?? 0), 0);
  const rest = total !== null ? total - used : null;
  const label = (id: string) => (id === "autre" && otherDetail.trim()) || (EXPENSE_CATEGORIES.find((c) => c.id === id)?.label ?? id);

  return (
    <div className="mt-3 space-y-2 rounded-btn bg-secondary-light/50 p-3">
      <p className="text-sm font-semibold text-secondary-text">Répartition du montant</p>
      {others.map((id) => (
        <div key={id} className="flex items-center gap-2">
          <label htmlFor={`split-${id}`} className="flex flex-1 items-center gap-2 text-base">
            <CategoryIcon id={id} size={18} className="text-secondary-dark" /> {label(id)}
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
          <CategoryIcon id={first} size={18} className="text-secondary-dark" />
          <span className="leading-tight">
            {label(first)}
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

