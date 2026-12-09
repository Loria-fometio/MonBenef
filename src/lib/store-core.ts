/**
 * Logique commune aux deux modes (Supabase et démo) : un « backend » ne fait que lire et écrire
 * des lignes ; tous les calculs (bénéfice, caisse, carnet de crédit) sont faits ici, une seule fois.
 */
import type { Budget, Customer, NewTransaction, Period, Profile, Transaction, TransactionFilters, TransactionPatch } from "@/types";
import type { Credentials, Store } from "@/lib/store-types";
import { UserError } from "@/lib/store-types";
import { customerBalances, OPS, profitEffect, summarize, walletBalances } from "@/lib/ops";
import { addDays, startOfDay } from "@/lib/utils";

export interface Backend {
  getProfile(): Promise<Profile | null>;
  signUp(input: Credentials & { name: string }): Promise<void>;
  signIn(input: Credentials): Promise<void>;
  signOut(): Promise<void>;
  updateName(name: string): Promise<void>;

  /** Lignes complètes, triées de la plus récente à la plus ancienne (occurred_at) */
  selectRows(filters: TransactionFilters): Promise<Transaction[]>;
  getRow(id: string): Promise<Transaction | null>;
  insertRows(rows: Transaction[]): Promise<void>;
  updateRow(id: string, patch: Partial<Transaction>): Promise<void>;
  deleteRow(id: string): Promise<void>;

  selectCustomers(): Promise<Customer[]>;
  insertCustomer(c: Customer): Promise<void>;

  getBudgets(): Promise<Budget[]>;
  saveBudget(period: Period, amount: number): Promise<void>;
  deleteBudget(period: Period): Promise<void>;

  /** Identifiant de l'utilisatrice connectée (erreur si la session a expiré) */
  userId(): Promise<string>;
}

export function uid() {
  return typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (c) => {
        const r = (Math.random() * 16) | 0;
        return (c === "x" ? r : (r & 0x3) | 0x8).toString(16);
      });
}

function validate(t: NewTransaction | TransactionPatch, isNew: boolean) {
  if (t.amount !== undefined && (!Number.isFinite(t.amount) || t.amount < 1)) throw new UserError("Entre un montant valide");
  if (isNew) {
    const op = OPS[(t as NewTransaction).type];
    if (!op) throw new UserError("Type d'opération inconnu");
    if (op.needsCustomer && !t.customer_id) throw new UserError("Choisis le client");
    if (op.categories && !t.category) throw new UserError("Choisis une catégorie");
    if (t.category === "autre" && !t.category_detail?.trim()) throw new UserError("Précise la catégorie « Autre »");
    if ((t as NewTransaction).type === "transfert" && (!t.to_wallet || t.to_wallet === (t.wallet ?? "especes")))
      throw new UserError("Choisis deux poches différentes");
  }
  if (t.occurred_at && new Date(t.occurred_at).getTime() > Date.now() + 60_000) throw new UserError("La date ne peut pas être dans le futur");
}

export function makeStore(b: Backend): Store {
  return {
    getProfile: () => b.getProfile(),
    signUp: (i) => b.signUp(i),
    signIn: (i) => b.signIn(i),
    signOut: () => b.signOut(),
    updateName: (n) => b.updateName(n),

    async addTransactions(lines) {
      const userId = await b.userId();
      const now = new Date().toISOString();
      const rows: Transaction[] = lines.map((t) => {
        validate(t, true);
        const op = OPS[t.type];
        return {
          id: uid(),
          user_id: userId,
          type: t.type,
          amount: Math.round(t.amount),
          category: op.categories ? t.category ?? null : null,
          category_detail: op.categories && t.category === "autre" ? t.category_detail?.trim().slice(0, 40) || null : null,
          description: t.description?.trim() || null,
          wallet: op.cash !== 0 || t.type === "transfert" ? t.wallet ?? "especes" : null,
          to_wallet: t.type === "transfert" ? t.to_wallet ?? null : null,
          customer_id: op.needsCustomer ? t.customer_id ?? null : null,
          occurred_at: t.occurred_at ?? now,
          created_at: now,
        };
      });
      await b.insertRows(rows);
      return rows;
    },

    async updateTransaction(id, patch) {
      validate(patch, false);
      const clean: Partial<Transaction> = { ...patch };
      if (patch.description !== undefined) clean.description = patch.description?.trim() || null;
      if (patch.category !== undefined || patch.category_detail !== undefined)
        clean.category_detail = patch.category === "autre" || (patch.category === undefined && patch.category_detail) ? patch.category_detail?.trim().slice(0, 40) || null : null;
      if (patch.amount !== undefined) clean.amount = Math.round(patch.amount);
      await b.updateRow(id, clean);
    },

    deleteTransaction: (id) => b.deleteRow(id),
    getTransaction: (id) => b.getRow(id),

    async listTransactions(filters, page, pageSize) {
      const rows = await b.selectRows(filters);
      return { items: rows.slice(page * pageSize, (page + 1) * pageSize), total: rows.length, summary: summarize(rows) };
    },

    async getSummary(start, end) {
      return summarize(await b.selectRows({ start, end }));
    },

    async getDaily(start, days) {
      const rows = await b.selectRows({ start, end: addDays(start, days) });
      const points = Array.from({ length: days }, (_, i) => ({ date: addDays(start, i), ventes: 0, depenses: 0, benefice: 0 }));
      for (const r of rows) {
        const index = Math.round((startOfDay(new Date(r.occurred_at)).getTime() - start.getTime()) / 86_400_000);
        const p = points[index];
        if (!p) continue;
        const effect = profitEffect(r);
        if (effect > 0) p.ventes += effect;
        else p.depenses -= effect;
        p.benefice = p.ventes - p.depenses;
      }
      return points;
    },

    async getBalances(until) {
      return walletBalances(await b.selectRows(until ? { end: until } : {}));
    },

    async listCustomers() {
      const [customers, rows] = await Promise.all([b.selectCustomers(), b.selectRows({ types: ["vente_credit", "remboursement_client"] })]);
      return customerBalances(customers, rows);
    },

    async addCustomer(name, phone) {
      const clean = name.trim();
      if (!clean) throw new UserError("Entre le nom du client");
      const c: Customer = { id: uid(), user_id: await b.userId(), name: clean, phone: phone?.trim() || null, created_at: new Date().toISOString() };
      await b.insertCustomer(c);
      return c;
    },

    getBudgets: () => b.getBudgets(),
    saveBudget: (p, a) => b.saveBudget(p, a),
    deleteBudget: (p) => b.deleteBudget(p),
  };
}

/** Filtre en mémoire (utilisé par le mode démo et par le cache hors-ligne) */
export function applyFilters(rows: Transaction[], f: TransactionFilters): Transaction[] {
  return rows
    .filter((t) => !f.types?.length || f.types.includes(t.type))
    .filter((t) => !f.start || new Date(t.occurred_at) >= f.start)
    .filter((t) => !f.end || new Date(t.occurred_at) < f.end)
    .filter((t) => !f.customerId || t.customer_id === f.customerId)
    .filter((t) => !f.wallet || t.wallet === f.wallet || t.to_wallet === f.wallet)
    .sort((a, b) => b.occurred_at.localeCompare(a.occurred_at) || b.created_at.localeCompare(a.created_at));
}
