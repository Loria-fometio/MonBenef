/**
 * MODE DÉMO : utilisé uniquement quand Supabase n'est pas configuré.
 * Les données restent dans le navigateur (localStorage) pour permettre de tester l'appli
 * sans backend. En production, c'est supabase-store.ts qui est utilisé.
 */
import type { Budget, NewTransaction, Period, Profile, Summary, Transaction, TransactionFilters } from "@/types";
import { parseIdentifier, validatePassword } from "@/lib/auth";
import { Credentials, Store, TransactionPage, UserError } from "@/lib/store-types";
import { groupByDay } from "@/lib/supabase-store";
import { addDays, startOfDay } from "@/lib/utils";

interface DemoUser extends Profile {
  authEmail: string;
  password: string;
}
interface DemoDb {
  users: DemoUser[];
  transactions: Transaction[];
  budgets: Budget[];
  sessionUserId: string | null;
}

const KEY = "monbenef-demo-v1";

function load(): DemoDb {
  if (typeof window === "undefined") return { users: [], transactions: [], budgets: [], sessionUserId: null };
  try {
    const raw = window.localStorage.getItem(KEY);
    if (raw) return JSON.parse(raw) as DemoDb;
  } catch {
    /* données corrompues : on repart de zéro */
  }
  return { users: [], transactions: [], budgets: [], sessionUserId: null };
}

function save(db: DemoDb) {
  window.localStorage.setItem(KEY, JSON.stringify(db));
}

function uid() {
  return typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : Math.random().toString(36).slice(2) + Date.now().toString(36);
}

function currentUserId(db: DemoDb): string {
  if (!db.sessionUserId) throw new UserError("Ta session a expiré. Reconnecte-toi.");
  return db.sessionUserId;
}

function filterTx(db: DemoDb, filters: TransactionFilters) {
  const userId = currentUserId(db);
  return db.transactions
    .filter((t) => t.user_id === userId)
    .filter((t) => !filters.type || filters.type === "all" || t.type === filters.type)
    .filter((t) => !filters.start || new Date(t.created_at) >= filters.start)
    .filter((t) => !filters.end || new Date(t.created_at) < filters.end)
    .sort((a, b) => b.created_at.localeCompare(a.created_at));
}

const pause = () => new Promise((r) => setTimeout(r, 120));

/** Génère ~4 semaines d'activité d'une vendeuse de plantains frits */
function seedTransactions(userId: string): Transaction[] {
  const out: Transaction[] = [];
  const today = startOfDay(new Date());
  const now = Date.now();
  let seed = 7;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
  const round = (n: number) => Math.round(n / 50) * 50;
  const push = (day: Date, hour: number, t: Omit<Transaction, "id" | "user_id" | "created_at">) => {
    const at = new Date(day.getTime() + hour * 3_600_000 + Math.floor(rand() * 50) * 60_000);
    if (at.getTime() > now) return;
    out.push({ ...t, id: uid(), user_id: userId, created_at: at.toISOString() });
  };
  for (let i = 27; i >= 0; i--) {
    const day = addDays(today, -i);
    const weekday = new Date(day.getTime() + 3_600_000).getUTCDay();
    if (weekday === 0 && rand() < 0.6) continue; // repos certains dimanches
    const boost = weekday === 3 || weekday === 6 ? 1.35 : 1;
    push(day, 6, { type: "depense", amount: round(3000 + rand() * 2500), category: "matieres_premieres", description: "Plantains au marché" });
    if (rand() < 0.5) push(day, 6.5, { type: "depense", amount: round(1000 + rand() * 800), category: "matieres_premieres", description: "Huile de palme" });
    if (rand() < 0.35) push(day, 7, { type: "depense", amount: 500, category: "transport", description: "Moto-taxi" });
    if (rand() < 0.2) push(day, 7.2, { type: "depense", amount: round(500 + rand() * 1000), category: "emballage", description: "Sachets et papier" });
    const sales = 3 + Math.floor(rand() * 3);
    for (let s = 0; s < sales; s++) {
      push(day, 9 + s * 2.5, { type: "vente", amount: round((1800 + rand() * 2200) * boost), category: null, description: s === 0 ? "Vente du matin" : null });
    }
  }
  return out;
}

export const demoStore: Store = {
  async getProfile() {
    const db = load();
    const user = db.users.find((u) => u.id === db.sessionUserId);
    if (!user) return null;
    return { id: user.id, name: user.name, email: user.email, phone: user.phone };
  },

  async signUp({ identifier, password, name }: Credentials & { name: string }) {
    await pause();
    const parsed = parseIdentifier(identifier);
    validatePassword(password);
    if (!name.trim()) throw new UserError("Entre ton nom.");
    const db = load();
    if (db.users.some((u) => u.authEmail === parsed.email))
      throw new UserError("Un compte existe déjà avec ce numéro ou cet email. Connecte-toi.");
    const user: DemoUser = { id: uid(), name: name.trim(), email: parsed.realEmail, phone: parsed.phone, authEmail: parsed.email, password };
    db.users.push(user);
    db.sessionUserId = user.id;
    save(db);
  },

  async signIn({ identifier, password }: Credentials) {
    await pause();
    const parsed = parseIdentifier(identifier);
    const db = load();
    const user = db.users.find((u) => u.authEmail === parsed.email && u.password === password);
    if (!user) throw new UserError("Numéro/email ou mot de passe incorrect.");
    db.sessionUserId = user.id;
    save(db);
  },

  async signOut() {
    const db = load();
    db.sessionUserId = null;
    save(db);
  },

  async updateName(name: string) {
    const db = load();
    const user = db.users.find((u) => u.id === currentUserId(db));
    if (user) user.name = name.trim();
    save(db);
  },

  async addTransaction(t: NewTransaction) {
    await pause();
    const db = load();
    const tx: Transaction = {
      id: uid(),
      user_id: currentUserId(db),
      type: t.type,
      amount: t.amount,
      category: t.category ?? null,
      description: t.description?.trim() || null,
      created_at: new Date().toISOString(),
    };
    db.transactions.push(tx);
    save(db);
    return tx;
  },

  async addTransactions(lines: NewTransaction[]) {
    await pause();
    const db = load();
    const userId = currentUserId(db);
    const createdAt = new Date().toISOString();
    const txs: Transaction[] = lines.map((t) => ({
      id: uid(),
      user_id: userId,
      type: t.type,
      amount: t.amount,
      category: t.category ?? null,
      description: t.description?.trim() || null,
      created_at: createdAt,
    }));
    db.transactions.push(...txs);
    save(db);
    return txs;
  },

  async deleteTransaction(id: string) {
    const db = load();
    const userId = currentUserId(db);
    db.transactions = db.transactions.filter((t) => !(t.id === id && t.user_id === userId));
    save(db);
  },

  async listTransactions(filters, page, pageSize): Promise<TransactionPage> {
    const all = filterTx(load(), filters);
    let sumVentes = 0;
    let sumDepenses = 0;
    for (const t of all) {
      if (t.type === "vente") sumVentes += t.amount;
      else sumDepenses += t.amount;
    }
    return { items: all.slice(page * pageSize, (page + 1) * pageSize), total: all.length, sumVentes, sumDepenses };
  },

  async getSummary(start: Date, end: Date): Promise<Summary> {
    const all = filterTx(load(), { start, end });
    const total_ventes = all.filter((t) => t.type === "vente").reduce((s, t) => s + t.amount, 0);
    const total_depenses = all.filter((t) => t.type === "depense").reduce((s, t) => s + t.amount, 0);
    return { total_ventes, total_depenses, benefice: total_ventes - total_depenses, nb_transactions: all.length };
  },

  async getDaily(start: Date, days: number) {
    return groupByDay(filterTx(load(), { start, end: addDays(start, days) }), start, days);
  },

  async getBudgets() {
    const db = load();
    const userId = currentUserId(db);
    return db.budgets.filter((b) => b.user_id === userId);
  },

  async saveBudget(period: Period, amount: number) {
    const db = load();
    const userId = currentUserId(db);
    const existing = db.budgets.find((b) => b.user_id === userId && b.period === period);
    if (existing) existing.amount = amount;
    else db.budgets.push({ id: uid(), user_id: userId, period, amount, created_at: new Date().toISOString() });
    save(db);
  },

  async deleteBudget(period: Period) {
    const db = load();
    const userId = currentUserId(db);
    db.budgets = db.budgets.filter((b) => !(b.user_id === userId && b.period === period));
    save(db);
  },
};

/** Crée (ou rouvre) le compte de démonstration "Maman Brigitte" avec des données d'exemple */
export async function openDemoAccount() {
  const db = load();
  const authEmail = "237690000000@tel.monbenef.app";
  let user = db.users.find((u) => u.authEmail === authEmail);
  if (!user) {
    user = { id: uid(), name: "Maman Brigitte", email: null, phone: "237690000000", authEmail, password: "demo123" };
    db.users.push(user);
    db.transactions.push(...seedTransactions(user.id));
    db.budgets.push({ id: uid(), user_id: user.id, period: "week", amount: 30000, created_at: new Date().toISOString() });
  }
  db.sessionUserId = user.id;
  save(db);
}
