/**
 * Mode hors-ligne (mode Supabase) : l'appli lit une copie locale des opérations et met chaque
 * écriture dans une file d'attente, envoyée au serveur dès que le réseau revient.
 *
 * - Lecture : copie locale (miroir) rafraîchie depuis Supabase au démarrage, au retour du réseau
 *   et au plus toutes les 60 s ; sans réseau, on lit le dernier miroir enregistré.
 * - Écriture : appliquée tout de suite au miroir (l'écran se met à jour), puis envoyée.
 *   Les identifiants sont générés par l'appli, donc une opération créée hors-ligne peut être
 *   modifiée ou supprimée avant même d'avoir été envoyée.
 */
import type { Budget, Customer, Transaction } from "@/types";
import type { Backend } from "@/lib/store-core";
import { applyFilters } from "@/lib/store-core";
import { UserError } from "@/lib/store-types";
import { isNetworkError } from "@/lib/supabase-store";

type OutboxItem =
  | { kind: "insert"; rows: Transaction[] }
  | { kind: "update"; id: string; patch: Partial<Transaction> }
  | { kind: "delete"; id: string }
  | { kind: "customer"; customer: Customer };

interface Mirror {
  rows: Transaction[];
  customers: Customer[];
  budgets: Budget[];
  syncedAt: number;
}

export interface SyncState {
  online: boolean;
  pending: number;
  syncing: boolean;
  lastError: string | null;
}

const MAX_AGE_MS = 60_000;
const EVENT = "monbenef-sync";

export function makeOfflineBackend(remote: Backend): Backend & { sync(): Promise<void>; state(): SyncState } {
  let mirror: Mirror | null = null;
  let loadedFor: string | null = null;
  let refreshing: Promise<void> | null = null;
  let flushing: Promise<void> | null = null;
  let lastError: string | null = null;

  const key = (userId: string, name: string) => `monbenef-${name}-${userId}`;
  const online = () => typeof navigator === "undefined" || navigator.onLine !== false;

  function readJSON<T>(k: string, fallback: T): T {
    try {
      const raw = localStorage.getItem(k);
      return raw ? (JSON.parse(raw) as T) : fallback;
    } catch {
      return fallback;
    }
  }
  function writeJSON(k: string, value: unknown) {
    try {
      localStorage.setItem(k, JSON.stringify(value));
    } catch {
      /* stockage plein : on continue en mémoire */
    }
  }

  const outbox = (userId: string) => readJSON<OutboxItem[]>(key(userId, "outbox"), []);
  const saveOutbox = (userId: string, items: OutboxItem[]) => writeJSON(key(userId, "outbox"), items);
  const saveMirror = (userId: string) => mirror && writeJSON(key(userId, "mirror"), mirror);

  function notify() {
    if (typeof window !== "undefined") window.dispatchEvent(new CustomEvent(EVENT));
  }

  /** Applique la file d'attente au miroir (ce qui n'est pas encore sur le serveur) */
  function applyPending(m: Mirror, items: OutboxItem[]): Mirror {
    const rows = [...m.rows];
    const customers = [...m.customers];
    for (const it of items) {
      if (it.kind === "insert") for (const r of it.rows) if (!rows.some((x) => x.id === r.id)) rows.push(r);
      if (it.kind === "update") {
        const i = rows.findIndex((x) => x.id === it.id);
        if (i >= 0) rows[i] = { ...rows[i], ...it.patch };
      }
      if (it.kind === "delete") {
        const i = rows.findIndex((x) => x.id === it.id);
        if (i >= 0) rows.splice(i, 1);
      }
      if (it.kind === "customer" && !customers.some((c) => c.id === it.customer.id)) customers.push(it.customer);
    }
    return { ...m, rows, customers };
  }

  async function refresh(userId: string) {
    if (!refreshing) {
      refreshing = (async () => {
        try {
          await flush(userId);
          const [rows, customers, budgets] = await Promise.all([remote.selectRows({}), remote.selectCustomers(), remote.getBudgets()]);
          mirror = applyPending({ rows, customers, budgets, syncedAt: Date.now() }, outbox(userId));
          saveMirror(userId);
          lastError = null;
        } finally {
          refreshing = null;
          notify();
        }
      })();
    }
    return refreshing;
  }

  /** Miroir prêt à lire : rafraîchi si possible, sinon dernier miroir enregistré */
  async function ready(): Promise<{ userId: string; m: Mirror }> {
    const userId = await remote.userId();
    if (loadedFor !== userId) {
      mirror = readJSON<Mirror | null>(key(userId, "mirror"), null);
      loadedFor = userId;
    }
    const stale = !mirror || Date.now() - mirror.syncedAt > MAX_AGE_MS;
    if (stale && online()) {
      try {
        await refresh(userId);
      } catch (e) {
        if (!mirror) throw e instanceof UserError ? e : new UserError("Pas de connexion internet. Ouvre l'appli une première fois avec du réseau.");
      }
    }
    if (!mirror) throw new UserError("Pas de connexion internet. Ouvre l'appli une première fois avec du réseau.");
    return { userId, m: mirror };
  }

  /** Envoie la file d'attente, dans l'ordre ; s'arrête au premier problème de réseau */
  async function flush(userId: string) {
    if (flushing) return flushing;
    flushing = (async () => {
      let items = outbox(userId);
      while (items.length && online()) {
        const it = items[0];
        try {
          if (it.kind === "insert") await remote.insertRows(it.rows);
          if (it.kind === "update") await remote.updateRow(it.id, it.patch);
          if (it.kind === "delete") await remote.deleteRow(it.id);
          if (it.kind === "customer") await remote.insertCustomer(it.customer);
        } catch (e) {
          // Réseau coupé ou session expirée : on garde la file et on réessaiera plus tard
          if (isNetworkError(e) || (e instanceof UserError && /^(Pas de connexion|Ta session)/.test(e.message))) {
            if (e instanceof UserError && e.message.startsWith("Ta session")) lastError = e.message;
            break;
          }
          // Refus du serveur (donnée invalide) : on retire l'élément pour ne pas bloquer la file
          lastError = "Une opération n'a pas pu être enregistrée sur le serveur et a été retirée.";
          console.error("Synchronisation refusée", it, e);
        }
        items = items.slice(1);
        saveOutbox(userId, items);
        notify();
      }
    })();
    try {
      await flushing;
    } finally {
      flushing = null;
    }
  }

  /** Écriture locale immédiate + envoi en arrière-plan */
  async function write(item: OutboxItem) {
    const { userId, m } = await ready();
    const items = [...outbox(userId), item];
    saveOutbox(userId, items);
    mirror = applyPending(m, [item]);
    saveMirror(userId);
    notify();
    flush(userId).catch(() => {});
  }

  if (typeof window !== "undefined") {
    window.addEventListener("online", () => {
      notify();
      remote
        .userId()
        .then((id) => refresh(id))
        .catch(() => {});
    });
    window.addEventListener("offline", notify);
  }

  return {
    ...remote,
    async signOut() {
      mirror = null;
      loadedFor = null;
      await remote.signOut();
    },

    async selectRows(f) {
      return applyFilters((await ready()).m.rows, f);
    },
    async getRow(id) {
      return (await ready()).m.rows.find((r) => r.id === id) ?? null;
    },
    insertRows: (rows) => write({ kind: "insert", rows }),
    updateRow: (id, patch) => write({ kind: "update", id, patch }),
    deleteRow: (id) => write({ kind: "delete", id }),
    async selectCustomers() {
      return [...(await ready()).m.customers].sort((a, b) => a.name.localeCompare(b.name));
    },
    insertCustomer: (customer) => write({ kind: "customer", customer }),

    async getBudgets() {
      return (await ready()).m.budgets;
    },
    async saveBudget(period, amount) {
      if (!online()) throw new UserError("Il faut du réseau pour changer le budget.");
      await remote.saveBudget(period, amount);
      const userId = await remote.userId();
      await refresh(userId).catch(() => {});
    },
    async deleteBudget(period) {
      if (!online()) throw new UserError("Il faut du réseau pour changer le budget.");
      await remote.deleteBudget(period);
      const userId = await remote.userId();
      await refresh(userId).catch(() => {});
    },

    async sync() {
      const userId = await remote.userId();
      await refresh(userId);
    },
    state(): SyncState {
      const pending = loadedFor ? outbox(loadedFor).reduce((s, it) => s + (it.kind === "insert" ? it.rows.length : 1), 0) : 0;
      return { online: online(), pending, syncing: !!flushing || !!refreshing, lastError };
    },
  };
}

export const SYNC_EVENT = EVENT;
