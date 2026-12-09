import { isDemoMode } from "@/lib/supabase";
import { demoBackend } from "@/lib/demo-store";
import { supabaseBackend } from "@/lib/supabase-store";
import { makeStore } from "@/lib/store-core";
import { UserError, type Store } from "@/lib/store-types";

export const store: Store = makeStore(isDemoMode ? demoBackend : supabaseBackend);
export { isDemoMode, UserError };
export type { DailyPoint } from "@/lib/store-types";

/** Message affichable à l'utilisatrice (jamais de message technique) */
export function errorMessage(e: unknown): string {
  if (e instanceof UserError) return e.message;
  return "Une erreur est survenue. Vérifie ta connexion et réessaie.";
}
