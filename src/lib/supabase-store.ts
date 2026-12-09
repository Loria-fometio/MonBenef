import type { Budget, Customer, Period, Profile, Transaction, TransactionFilters } from "@/types";
import { getSupabase } from "@/lib/supabase";
import { parseIdentifier, translateAuthError, validatePassword } from "@/lib/auth";
import { Credentials, UserError } from "@/lib/store-types";
import type { Backend } from "@/lib/store-core";

export function isNetworkError(error: unknown): boolean {
  const m = (error as { message?: string })?.message?.toLowerCase() ?? "";
  return m.includes("fetch") || m.includes("network") || m.includes("load failed");
}

function fail(error: { message: string; code?: string } | null, fallback = "Impossible d'enregistrer. Vérifie ta connexion et réessaie.") {
  if (!error) return;
  // Détail technique visible dans la console du navigateur (F12) pour le diagnostic
  console.error("[MonBenef] Erreur Supabase :", error);
  if (isNetworkError(error)) throw new UserError("Pas de connexion internet. Vérifie ton réseau et réessaie.");
  if (error.code === "PGRST301" || /jwt/i.test(error.message)) throw new UserError("Ta session a expiré. Reconnecte-toi.");
  throw new UserError(fallback);
}

function toTransaction(row: Record<string, unknown>): Transaction {
  return { ...(row as unknown as Transaction), amount: Number(row.amount) };
}

const PAGE = 1000; // limite de lignes par requête Supabase

export const supabaseBackend: Backend = {
  async userId() {
    const { data } = await getSupabase().auth.getSession();
    const id = data.session?.user.id;
    if (!id) throw new UserError("Ta session a expiré. Reconnecte-toi.");
    return id;
  },

  async getProfile(): Promise<Profile | null> {
    // getSession lit la session locale : fonctionne aussi sans réseau
    const { data } = await getSupabase().auth.getSession();
    const user = data.session?.user;
    if (!user) return null;
    const meta = user.user_metadata ?? {};
    return { id: user.id, name: (meta.name as string) || "", phone: (meta.phone as string) || null, email: (meta.real_email as string) || null };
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
    if (!data.session) throw new UserError("Compte créé. Confirme ton email via le lien reçu, puis connecte-toi.");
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
    const { data, error } = await getSupabase().auth.updateUser({ data: { name: name.trim() } });
    fail(error);
    if (data.user) await getSupabase().from("profiles").update({ name: name.trim() }).eq("id", data.user.id);
  },

  async selectRows(f: TransactionFilters) {
    const out: Transaction[] = [];
    for (let from = 0; ; from += PAGE) {
      let q = getSupabase().from("transactions").select("*");
      if (f.types?.length) q = q.in("type", f.types);
      if (f.start) q = q.gte("occurred_at", f.start.toISOString());
      if (f.end) q = q.lt("occurred_at", f.end.toISOString());
      if (f.customerId) q = q.eq("customer_id", f.customerId);
      if (f.wallet) q = q.or(`wallet.eq.${f.wallet},to_wallet.eq.${f.wallet}`);
      const { data, error } = await q
        .order("occurred_at", { ascending: false })
        .order("created_at", { ascending: false })
        .range(from, from + PAGE - 1);
      fail(error, "Impossible de charger tes opérations.");
      out.push(...(data ?? []).map(toTransaction));
      if (!data || data.length < PAGE) break;
    }
    return out;
  },

  async getRow(id) {
    const { data, error } = await getSupabase().from("transactions").select("*").eq("id", id).maybeSingle();
    fail(error, "Impossible de charger l'opération.");
    return data ? toTransaction(data) : null;
  },

  async insertRows(rows) {
    // Un seul insert : tout est enregistré, ou rien. Les id sont générés par l'appli (utile hors-ligne).
    const { error } = await getSupabase().from("transactions").insert(rows);
    fail(error);
  },

  async updateRow(id, patch) {
    const { error } = await getSupabase().from("transactions").update(patch).eq("id", id);
    fail(error, "Impossible de modifier. Vérifie ta connexion et réessaie.");
  },

  async deleteRow(id) {
    const { error } = await getSupabase().from("transactions").delete().eq("id", id);
    fail(error, "Impossible de supprimer. Vérifie ta connexion et réessaie.");
  },

  async selectCustomers() {
    const { data, error } = await getSupabase().from("customers").select("*").order("name");
    fail(error, "Impossible de charger tes clients.");
    return (data ?? []) as Customer[];
  },

  async insertCustomer(c) {
    const { error } = await getSupabase().from("customers").insert(c);
    fail(error);
  },

  async getBudgets() {
    const { data, error } = await getSupabase().from("budgets").select("*");
    fail(error, "Impossible de charger le budget.");
    return (data ?? []).map((b) => ({ ...b, amount: Number(b.amount) })) as Budget[];
  },

  async saveBudget(period: Period, amount: number) {
    const user_id = await supabaseBackend.userId();
    const { error } = await getSupabase().from("budgets").upsert({ user_id, period, amount }, { onConflict: "user_id,period" });
    fail(error);
  },

  async deleteBudget(period: Period) {
    const { error } = await getSupabase().from("budgets").delete().eq("period", period);
    fail(error, "Impossible de supprimer le budget.");
  },
};
