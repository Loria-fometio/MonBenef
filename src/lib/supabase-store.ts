import type { Budget, NewTransaction, Period, Profile, Summary, Transaction, TransactionFilters } from "@/types";
import { getSupabase } from "@/lib/supabase";
import { parseIdentifier, translateAuthError, validatePassword } from "@/lib/auth";
import { Credentials, DailyPoint, Store, TransactionPage, UserError } from "@/lib/store-types";
import { addDays, startOfDay } from "@/lib/utils";

function fail(error: { message: string } | null, fallback = "Impossible d'enregistrer. Vérifie ta connexion et réessaie.") {
  if (!error) return;
  const m = error.message.toLowerCase();
  if (m.includes("fetch") || m.includes("network")) throw new UserError("Pas de connexion internet. Vérifie ton réseau et réessaie.");
  throw new UserError(fallback);
}

function toTransaction(row: Record<string, unknown>): Transaction {
  return { ...(row as unknown as Transaction), amount: Number(row.amount) };
}

export function groupByDay(rows: { type: string; amount: number | string; created_at: string }[], start: Date, days: number): DailyPoint[] {
  const points: DailyPoint[] = Array.from({ length: days }, (_, i) => ({
    date: addDays(start, i),
    ventes: 0,
    depenses: 0,
    benefice: 0,
  }));
  for (const row of rows) {
    const day = startOfDay(new Date(row.created_at));
    const index = Math.round((day.getTime() - start.getTime()) / 86_400_000);
    const point = points[index];
    if (!point) continue;
    const amount = Number(row.amount);
    if (row.type === "vente") point.ventes += amount;
    else point.depenses += amount;
    point.benefice = point.ventes - point.depenses;
  }
  return points;
}

export const supabaseStore: Store = {
  async getProfile(): Promise<Profile | null> {
    const { data } = await getSupabase().auth.getUser();
    const user = data.user;
    if (!user) return null;
    const meta = user.user_metadata ?? {};
    return {
      id: user.id,
      name: (meta.name as string) || "",
      phone: (meta.phone as string) || null,
      email: (meta.real_email as string) || null,
    };
  },

  async signUp({ identifier, password, name }: Credentials & { name: string }) {
    const parsed = parseIdentifier(identifier);
    validatePassword(password);
    if (!name.trim()) throw new UserError("Entre ton nom.");
    const { data, error } = await getSupabase().auth.signUp({
      email: parsed.email,
      password,
      options: { data: { name: name.trim(), phone: parsed.phone, real_email: parsed.realEmail } },
    });
    if (error) throw new UserError(translateAuthError(error.message));
    if (!data.session) {
      throw new UserError("Compte créé. Confirme ton email via le lien reçu, puis connecte-toi.");
    }
  },

  async signIn({ identifier, password }: Credentials) {
    const parsed = parseIdentifier(identifier);
    const { error } = await getSupabase().auth.signInWithPassword({ email: parsed.email, password });
    if (error) throw new UserError(translateAuthError(error.message));
  },

  async signOut() {
    await getSupabase().auth.signOut();
  },

  async updateName(name: string) {
    const { error } = await getSupabase().auth.updateUser({ data: { name: name.trim() } });
    fail(error);
    const { data } = await getSupabase().auth.getUser();
    if (data.user) await getSupabase().from("profiles").update({ name: name.trim() }).eq("id", data.user.id);
  },

  async addTransaction(t: NewTransaction) {
    const { data: auth } = await getSupabase().auth.getUser();
    if (!auth.user) throw new UserError("Ta session a expiré. Reconnecte-toi.");
    const { data, error } = await getSupabase()
      .from("transactions")
      .insert({
        user_id: auth.user.id,
        type: t.type,
        amount: t.amount,
        category: t.category ?? null,
        description: t.description?.trim() || null,
      })
      .select()
      .single();
    fail(error);
    return toTransaction(data);
  },

  async addTransactions(lines: NewTransaction[]) {
    const { data: auth } = await getSupabase().auth.getUser();
    if (!auth.user) throw new UserError("Ta session a expiré. Reconnecte-toi.");
    const createdAt = new Date().toISOString();
    // Un seul insert : tout est enregistré, ou rien
    const { data, error } = await getSupabase()
      .from("transactions")
      .insert(
        lines.map((t) => ({
          user_id: auth.user!.id,
          type: t.type,
          amount: t.amount,
          category: t.category ?? null,
          description: t.description?.trim() || null,
          created_at: createdAt,
        })),
      )
      .select();
    fail(error);
    return (data ?? []).map(toTransaction);
  },

  async deleteTransaction(id: string) {
    const { error } = await getSupabase().from("transactions").delete().eq("id", id);
    fail(error, "Impossible de supprimer. Vérifie ta connexion et réessaie.");
  },

  async listTransactions(filters: TransactionFilters, page: number, pageSize: number): Promise<TransactionPage> {
    const sb = getSupabase();
    const apply = <Q extends { eq: Function; gte: Function; lt: Function }>(q: Q): Q => {
      let query = q;
      if (filters.type && filters.type !== "all") query = query.eq("type", filters.type);
      if (filters.start) query = query.gte("created_at", filters.start.toISOString());
      if (filters.end) query = query.lt("created_at", filters.end.toISOString());
      return query;
    };
    const from = page * pageSize;
    const [list, totals] = await Promise.all([
      apply(sb.from("transactions").select("*", { count: "exact" }))
        .order("created_at", { ascending: false })
        .range(from, from + pageSize - 1),
      apply(sb.from("transactions").select("type, amount")),
    ]);
    fail(list.error, "Impossible de charger l'historique.");
    fail(totals.error, "Impossible de charger l'historique.");
    let sumVentes = 0;
    let sumDepenses = 0;
    for (const row of totals.data ?? []) {
      if (row.type === "vente") sumVentes += Number(row.amount);
      else sumDepenses += Number(row.amount);
    }
    return {
      items: (list.data ?? []).map(toTransaction),
      total: list.count ?? 0,
      sumVentes,
      sumDepenses,
    };
  },

  async getSummary(start: Date, end: Date): Promise<Summary> {
    const { data, error } = await getSupabase().rpc("get_dashboard_summary", {
      p_start: start.toISOString(),
      p_end: end.toISOString(),
    });
    fail(error, "Impossible de charger le tableau de bord.");
    return {
      total_ventes: Number(data?.total_ventes ?? 0),
      total_depenses: Number(data?.total_depenses ?? 0),
      benefice: Number(data?.benefice ?? 0),
      nb_transactions: Number(data?.nb_transactions ?? 0),
    };
  },

  async getDaily(start: Date, days: number) {
    const { data, error } = await getSupabase()
      .from("transactions")
      .select("type, amount, created_at")
      .gte("created_at", start.toISOString())
      .lt("created_at", addDays(start, days).toISOString());
    fail(error, "Impossible de charger le graphique.");
    return groupByDay(data ?? [], start, days);
  },

  async getBudgets() {
    const { data, error } = await getSupabase().from("budgets").select("*");
    fail(error, "Impossible de charger le budget.");
    return (data ?? []).map((b) => ({ ...b, amount: Number(b.amount) })) as Budget[];
  },

  async saveBudget(period: Period, amount: number) {
    const { data: auth } = await getSupabase().auth.getUser();
    if (!auth.user) throw new UserError("Ta session a expiré. Reconnecte-toi.");
    const { error } = await getSupabase()
      .from("budgets")
      .upsert({ user_id: auth.user.id, period, amount }, { onConflict: "user_id,period" });
    fail(error);
  },

  async deleteBudget(period: Period) {
    const { error } = await getSupabase().from("budgets").delete().eq("period", period);
    fail(error, "Impossible de supprimer le budget.");
  },
};
