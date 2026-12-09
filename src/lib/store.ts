import { isDemoMode } from "@/lib/supabase";
import { demoStore } from "@/lib/demo-store";
import { supabaseStore } from "@/lib/supabase-store";
import { UserError, type Store } from "@/lib/store-types";

export const store: Store = isDemoMode ? demoStore : supabaseStore;
export { isDemoMode, UserError };
export type { DailyPoint } from "@/lib/store-types";

/** Message affichable à l'utilisatrice (jamais de message technique) */
export function errorMessage(e: unknown): string {
  if (e instanceof UserError) return e.message;
  return "Une erreur est survenue. Vérifie ta connexion et réessaie.";
}
