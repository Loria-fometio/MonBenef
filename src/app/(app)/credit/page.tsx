"use client";


import { t, plural } from "@/i18n";
import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft, HandCoins, Loader2, MessageCircle, NotebookPen, Phone, UserPlus, X } from "lucide-react";
import type { CustomerBalance, Transaction } from "@/types";
import { TransactionList } from "@/components/TransactionList";
import { useToast } from "@/components/Providers";
import { errorMessage, store } from "@/lib/store";
import { whatsappReminder } from "@/lib/ops";
import { cn, formatFCFA, formatShortDate } from "@/lib/utils";

/** Nombre de jours depuis une date */
function daysSince(iso: string) {
  return Math.floor((Date.now() - new Date(iso).getTime()) / 86_400_000);
}

export default function CreditPage() {
  const toast = useToast();
  const [customers, setCustomers] = useState<CustomerBalance[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [open, setOpen] = useState<CustomerBalance | null>(null);
  const [history, setHistory] = useState<Transaction[]>([]);

  const load = useCallback(async () => {
    setError(null);
    try {
      setCustomers(await store.listCustomers());
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    if (!open) return;
    store
      .listTransactions({ customerId: open.id }, 0, 100)
      .then((r) => setHistory(r.items))
      .catch(() => setHistory([]));
  }, [open]);

  async function addCustomer(e: React.FormEvent) {
    e.preventDefault();
    try {
      await store.addCustomer(name, phone);
      toast(t("{name} ajouté à ton carnet", { name: name.trim() }));
      setName("");
      setPhone("");
      setAdding(false);
      await load();
    } catch (err) {
      toast(errorMessage(err), "error");
    }
  }

  const debtors = customers.filter((c) => c.owed > 0);
  const totalOwed = debtors.reduce((s, c) => s + c.owed, 0);

  return (
    <div className="space-y-5">
      <header className="flex items-center gap-2">
        <Link href="/dashboard" aria-label={t("Retour")} className="-ml-2 flex h-10 w-10 items-center justify-center rounded-full hover:bg-line/60">
          <ArrowLeft size={24} />
        </Link>
        <h1 className="text-2xl font-bold">{t("Carnet de crédit")}</h1>
      </header>

      <div className="card border-l-4 border-accent">
        <p className="flex items-center gap-1.5 text-sm text-ink-muted">
          <NotebookPen size={18} className="text-accent" /> {t("On me doit")}
        </p>
        <p className="amount mt-1 text-[2rem] leading-tight">{formatFCFA(totalOwed)}</p>
        <p className="text-sm text-ink-muted">
          {debtors.length === 0 ? t("Personne ne te doit d'argent.") : plural(debtors.length, "{n} client avec une dette en cours", "{n} clients avec une dette en cours")}
        </p>
      </div>

      <div className="grid grid-cols-2 gap-2">
        <Link href="/add?type=vente_credit" className="btn-primary px-2">
          <NotebookPen size={18} /> {t("Vente à crédit")}
        </Link>
        <Link href="/add?type=remboursement_client" className="btn border border-line bg-white px-2 text-ink">
          <HandCoins size={18} /> {t("Remboursement")}
        </Link>
      </div>

      {error && (
        <div role="alert" className="card text-danger">
          {error} <button className="font-semibold underline" onClick={load}>{t("Réessayer")}</button>
        </div>
      )}

      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-xl font-semibold">{t("Mes clients")}</h2>
          <button onClick={() => setAdding((a) => !a)} className="flex items-center gap-1 text-sm font-semibold text-accent">
            <UserPlus size={18} /> {t("Ajouter")}
          </button>
        </div>

        {adding && (
          <form onSubmit={addCustomer} className="card space-y-3">
            <input className="input" placeholder={t("Nom du client")} aria-label={t("Nom du client")} value={name} onChange={(e) => setName(e.target.value)} />
            <input className="input" placeholder={t("Téléphone (pour le rappel WhatsApp)")} aria-label={t("Téléphone")} inputMode="tel" value={phone} onChange={(e) => setPhone(e.target.value)} />
            <button className="btn-primary w-full">{t("Ajouter au carnet")}</button>
          </form>
        )}

        {loading ? (
          <div className="flex justify-center py-6 text-ink-muted">
            <Loader2 className="animate-spin" />
          </div>
        ) : customers.length === 0 ? (
          <p className="card text-center text-base text-ink-muted">{t("Ton carnet est vide. Une vente à crédit ajoute le client automatiquement.")}</p>
        ) : (
          <ul className="divide-y divide-line overflow-hidden rounded-card bg-white shadow-sm">
            {customers.map((c) => {
              const late = c.oldestUnpaid ? daysSince(c.oldestUnpaid) : 0;
              return (
                <li key={c.id}>
                  <button onClick={() => setOpen(c)} className="flex w-full items-center gap-3 px-4 py-3 text-left hover:bg-app">
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-accent/10 text-base font-bold text-accent">
                      {c.name.slice(0, 1).toUpperCase()}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-base font-semibold">{c.name}</span>
                      <span className={cn("block text-sm", late > 30 ? "font-semibold text-danger" : "text-ink-muted")}>
                        {c.owed > 0 && c.oldestUnpaid ? t("Depuis le {date} ({n} j)", { date: formatShortDate(new Date(c.oldestUnpaid)), n: late }) : t("Rien à payer")}
                      </span>
                    </span>
                    <span className={cn("amount whitespace-nowrap", c.owed > 0 ? "text-ink" : "text-primary-dark")}>
                      {c.owed > 0 ? formatFCFA(c.owed) : c.owed < 0 ? t("avance {montant}", { montant: formatFCFA(-c.owed, false) }) : t("Soldé")}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      {/* Fiche client */}
      {open && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 sm:items-center" onClick={() => setOpen(null)}>
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="client-title"
            className="max-h-[85vh] w-full max-w-app space-y-4 overflow-y-auto rounded-t-card bg-app p-4 shadow-xl sm:rounded-card"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-2">
              <div>
                <h2 id="client-title" className="text-xl font-semibold">{open.name}</h2>
                {open.phone && (
                  <p className="flex items-center gap-1 text-sm text-ink-muted">
                    <Phone size={14} /> {open.phone}
                  </p>
                )}
              </div>
              <button onClick={() => setOpen(null)} aria-label={t("Fermer")} className="flex h-10 w-10 items-center justify-center rounded-full hover:bg-line/60">
                <X size={22} />
              </button>
            </div>
            <div className="card">
              <p className="text-sm text-ink-muted">{t("Doit encore")}</p>
              <p className="amount text-2xl">{formatFCFA(Math.max(open.owed, 0))}</p>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <Link href="/add?type=remboursement_client" className="btn-primary px-2">
                <HandCoins size={18} /> {t("Il rembourse")}
              </Link>
              {open.owed > 0 && open.phone ? (
                <a href={whatsappReminder(open.name, open.phone, formatFCFA(open.owed))} target="_blank" rel="noopener noreferrer" className="btn border border-line bg-white px-2 text-ink">
                  <MessageCircle size={18} /> {t("Rappel WhatsApp")}
                </a>
              ) : (
                <Link href="/add?type=vente_credit" className="btn border border-line bg-white px-2 text-ink">
                  <NotebookPen size={18} /> {t("Nouveau crédit")}
                </Link>
              )}
            </div>
            {history.length > 0 && <TransactionList transactions={history} customerNames={{ [open.id]: open.name }} />}
          </div>
        </div>
      )}
    </div>
  );
}
