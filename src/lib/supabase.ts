import { createBrowserClient } from "@supabase/ssr";
import type { SupabaseClient } from "@supabase/supabase-js";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
// Nouveau nom Supabase (sb_publishable_...) ou ancien nom (clé anon)
const anonKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

/** Sans clés Supabase, l'appli tourne en mode démo (données sur l'appareil). */
export const isDemoMode = !url || !anonKey;

let client: SupabaseClient | null = null;

/** Client Supabase côté navigateur (session JWT stockée en cookie, 7 jours). */
export function getSupabase(): SupabaseClient {
  if (isDemoMode) throw new Error("Supabase n'est pas configuré (mode démo).");
  if (!client) {
    client = createBrowserClient(url!, anonKey!, {
      cookieOptions: { maxAge: 60 * 60 * 24 * 7, sameSite: "lax", path: "/" },
    });
  }
  return client;
}
