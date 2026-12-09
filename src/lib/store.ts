import { t } from "@/i18n";
import { isDemoMode } from "@/lib/supabase";
import { demoBackend } from "@/lib/demo-store";
import { supabaseBackend } from "@/lib/supabase-store";
import { makeStore } from "@/lib/store-core";
import { makeOfflineBackend, type SyncState } from "@/lib/offline";
import { UserError, type Store } from "@/lib/store-types";

/** En mode réel, Supabase est enveloppé par la couche hors-ligne (copie locale + file d'attente) */
const offline = isDemoMode ? null : makeOfflineBackend(supabaseBackend);

export const store: Store = makeStore(offline ?? demoBackend);

export function syncState(): SyncState {
  return offline?.state() ?? { online: true, pending: 0, syncing: false, lastError: null };
}

export async function syncNow() {
  await offline?.sync();
}
export { isDemoMode, UserError };
export type { DailyPoint } from "@/lib/store-types";

/** Message affichable à l'utilisatrice (jamais de message technique) */
export function errorMessage(e: unknown): string {
  if (e instanceof UserError) return t(e.message);
  return t("Une erreur est survenue. Vérifie ta connexion et réessaie.");
}
