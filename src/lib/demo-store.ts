/**
 * MODE DÉMO : utilisé uniquement quand Supabase n'est pas configuré.
 * Les données restent dans le navigateur (localStorage) pour tester l'appli sans serveur.
 */
import type { Budget, Customer, OpType, Profile, Transaction, Wallet } from "@/types";
import { parseIdentifier, validatePassword } from "@/lib/auth";
import { Credentials, UserError } from "@/lib/store-types";
import { applyFilters, uid, type Backend } from "@/lib/store-core";
import { addDays, startOfDay } from "@/lib/utils";

interface DemoUser extends Profile {
  authEmail: string;
  password: string;
}
interface DemoDb {
  version: 2;
  users: DemoUser[];
  transactions: Transaction[];
  customers: Customer[];
  budgets: Budget[];
  sessionUserId: string | null;
}

const KEY = "monbenef-demo-v1";

function empty(): DemoDb {
  return { version: 2, users: [], transactions: [], customers: [], budgets: [], sessionUserId: null };
}

function load(): DemoDb {
  if (typeof window === "undefined") return empty();
  try {
    const raw = window.localStorage.getItem(KEY);
    if (raw) {
      const db = JSON.parse(raw) as Partial<DemoDb> & { transactions: Partial<Transaction>[] };
      // Migration des données de la première version (vente/dépense uniquement)
      return {
        ...empty(),
        ...db,
        version: 2,
        customers: db.customers ?? [],
        transactions: db.transactions.map((t) => ({
          ...t,
          wallet: t.wallet !== undefined ? t.wallet : t.type === "vente" || t.type === "depense" ? "especes" : null,
          to_wallet: t.to_wallet ?? null,
          customer_id: t.customer_id ?? null,
          occurred_at: t.occurred_at ?? t.created_at!,
        })) as Transaction[],
      };
    }
  } catch {
    /* données corrompues : on repart de zéro */
  }
  return empty();
}

function save(db: DemoDb) {
  window.localStorage.setItem(KEY, JSON.stringify(db));
}

function currentUserId(db: DemoDb): string {
  if (!db.sessionUserId) throw new UserError("Ta session a expiré. Reconnecte-toi.");
  return db.sessionUserId;
}

const pause = () => new Promise((r) => setTimeout(r, 100));

export const demoBackend: Backend = {
  async userId() {
    return currentUserId(load());
  },

  async getProfile() {
    const db = load();
    const user = db.users.find((u) => u.id === db.sessionUserId);
    return user ? { id: user.id, name: user.name, email: user.email, phone: user.phone } : null;
  },

  async signUp({ identifier, password, name }) {
    await pause();
    const parsed = parseIdentifier(identifier);
    validatePassword(password);
    if (!name.trim()) throw new UserError("Entre ton nom.");
    const db = load();
    if (db.users.some((u) => u.authEmail === parsed.email)) throw new UserError("Un compte existe déjà avec ce numéro ou cet email. Connecte-toi.");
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

  async updateName(name) {
    const db = load();
    const user = db.users.find((u) => u.id === currentUserId(db));
    if (user) user.name = name.trim();
    save(db);
  },

  async selectRows(f) {
    const db = load();
    const userId = currentUserId(db);
    return applyFilters(db.transactions.filter((t) => t.user_id === userId), f);
  },

  async getRow(id) {
    const db = load();
    return db.transactions.find((t) => t.id === id && t.user_id === currentUserId(db)) ?? null;
  },

  async insertRows(rows) {
    await pause();
    const db = load();
    db.transactions.push(...rows);
    save(db);
  },

  async updateRow(id, patch) {
    await pause();
    const db = load();
    const t = db.transactions.find((x) => x.id === id && x.user_id === currentUserId(db));
    if (!t) throw new UserError("Opération introuvable.");
    Object.assign(t, patch);
    save(db);
  },

  async deleteRow(id) {
    const db = load();
    const userId = currentUserId(db);
    db.transactions = db.transactions.filter((t) => !(t.id === id && t.user_id === userId));
    save(db);
  },

  async selectCustomers() {
    const db = load();
    const userId = currentUserId(db);
    return db.customers.filter((c) => c.user_id === userId).sort((a, b) => a.name.localeCompare(b.name));
  },

  async insertCustomer(c) {
    const db = load();
    db.customers.push(c);
    save(db);
  },

  async getBudgets() {
    const db = load();
    return db.budgets.filter((b) => b.user_id === currentUserId(db));
  },

  async saveBudget(period, amount) {
    const db = load();
    const userId = currentUserId(db);
    const existing = db.budgets.find((b) => b.user_id === userId && b.period === period);
    if (existing) existing.amount = amount;
    else db.budgets.push({ id: uid(), user_id: userId, period, amount, created_at: new Date().toISOString() });
    save(db);
  },

  async deleteBudget(period) {
    const db = load();
    const userId = currentUserId(db);
    db.budgets = db.budgets.filter((b) => !(b.user_id === userId && b.period === period));
    save(db);
  },
};

/* ---------- Données d'exemple : 4 semaines d'une vendeuse de plantains frits ---------- */

function seed(userId: string): { transactions: Transaction[]; customers: Customer[] } {
  const out: Transaction[] = [];
  const today = startOfDay(new Date());
  const now = Date.now();
  let s = 7;
  const rand = () => {
    s = (s * 16807) % 2147483647;
    return s / 2147483647;
  };
  const round = (n: number) => Math.round(n / 50) * 50;
  const created = new Date(today.getTime() - 28 * 86_400_000).toISOString();
  const customers: Customer[] = [
    { id: uid(), user_id: userId, name: "Maman Rose", phone: "677112233", created_at: created },
    { id: uid(), user_id: userId, name: "M. Ebongue (instituteur)", phone: "699445566", created_at: created },
    { id: uid(), user_id: userId, name: "Junior, moto-taxi", phone: null, created_at: created },
  ];
  const push = (day: Date, hour: number, type: OpType, amount: number, extra: Partial<Transaction> = {}) => {
    const at = new Date(day.getTime() + hour * 3_600_000 + Math.floor(rand() * 50) * 60_000);
    if (at.getTime() > now) return;
    out.push({
      id: uid(),
      user_id: userId,
      type,
      amount,
      category: null,
      description: null,
      wallet: "especes",
      to_wallet: null,
      customer_id: null,
      occurred_at: at.toISOString(),
      created_at: at.toISOString(),
      ...extra,
    });
  };
  push(addDays(today, -27), 6, "apport", 10000, { description: "Fonds de départ" });
  for (let i = 27; i >= 0; i--) {
    const day = addDays(today, -i);
    const weekday = new Date(day.getTime() + 3_600_000).getUTCDay();
    if (weekday === 0 && rand() < 0.6) {
      push(day, 15, "epargne", 5000, { description: "Tontine du dimanche" });
      continue;
    }
    const boost = weekday === 3 || weekday === 6 ? 1.35 : 1;
    if (weekday === 1) push(day, 6, "achat_stock", round(9000 + rand() * 3000), { description: "Régimes de plantains (semaine)" });
    push(day, 6.2, "depense", round(1500 + rand() * 1500), { category: "matieres_premieres", description: "Huile et charbon" });
    push(day, 6.5, "depense", 100, { category: "ticket", description: "Ticket du marché" });
    if (rand() < 0.35) push(day, 7, "depense", 500, { category: "transport", description: "Moto-taxi" });
    const sales = 3 + Math.floor(rand() * 3);
    for (let k = 0; k < sales; k++) {
      const wallet: Wallet = rand() < 0.25 ? "momo" : rand() < 0.12 ? "om" : "especes";
      push(day, 9 + k * 2.5, "vente", round((1800 + rand() * 2200) * boost), { wallet, description: k === 0 ? "Vente du matin" : null });
    }
    if (rand() < 0.3) {
      const c = customers[Math.floor(rand() * customers.length)];
      push(day, 12, "vente_credit", round(500 + rand() * 1500), { customer_id: c.id, wallet: null, description: "Portions à crédit" });
    }
    push(day, 19, "retrait_perso", round(1500 + rand() * 1500), { description: "Ration de la maison" });
    if (weekday === 5) push(day, 17, "transfert", 5000, { wallet: "momo", to_wallet: "especes", description: "Retrait MoMo chez l'agent" });
    if (weekday === 5) push(day, 17.1, "depense", 100, { category: "frais", wallet: "momo", description: "Frais de retrait MoMo" });
  }
  // Un remboursement partiel
  push(addDays(today, -3), 18, "remboursement_client", 1000, { customer_id: customers[1].id, description: "Acompte fin de mois" });
  return { transactions: out, customers };
}

/** Crée (ou rouvre) le compte de démonstration « Maman Brigitte » avec des données d'exemple */
export async function openDemoAccount() {
  const db = load();
  const authEmail = "237690000000@tel.monbenef.app";
  let user = db.users.find((u) => u.authEmail === authEmail);
  if (user) {
    // Ancien compte démo (première version) : on régénère des données d'exemple complètes
    const hasNewTypes = db.transactions.some((t) => t.user_id === user!.id && t.type === "vente_credit");
    if (!hasNewTypes) {
      db.transactions = db.transactions.filter((t) => t.user_id !== user!.id);
      db.customers = db.customers.filter((c) => c.user_id !== user!.id);
      const data = seed(user.id);
      db.transactions.push(...data.transactions);
      db.customers.push(...data.customers);
    }
  } else {
    user = { id: uid(), name: "Maman Brigitte", email: null, phone: "237690000000", authEmail, password: "demo123" };
    db.users.push(user);
    const data = seed(user.id);
    db.transactions.push(...data.transactions);
    db.customers.push(...data.customers);
    db.budgets.push({ id: uid(), user_id: user.id, period: "week", amount: 45000, created_at: new Date().toISOString() });
  }
  db.sessionUserId = user.id;
  save(db);
}
