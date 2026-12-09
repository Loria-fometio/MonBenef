"use client";


import { t, plural } from "@/i18n";
import { useEffect, useState } from "react";
import { CloudOff, RefreshCw, CloudUpload } from "lucide-react";
import { SYNC_EVENT } from "@/lib/offline";
import { isDemoMode, syncNow, syncState } from "@/lib/store";
import { cn } from "@/lib/utils";

/** Bandeau hors-ligne : montre les opérations en attente d'envoi et permet de relancer l'envoi. */
export function SyncBanner() {
  const [s, setS] = useState(syncState);

  useEffect(() => {
    const update = () => setS(syncState());
    update();
    window.addEventListener(SYNC_EVENT, update);
    window.addEventListener("online", update);
    window.addEventListener("offline", update);
    return () => {
      window.removeEventListener(SYNC_EVENT, update);
      window.removeEventListener("online", update);
      window.removeEventListener("offline", update);
    };
  }, []);

  if (isDemoMode || (s.online && s.pending === 0)) return null;

  const n = s.pending;
  const waiting = n > 0 ? plural(n, "{n} opération en attente d'envoi", "{n} opérations en attente d'envoi") : "";
  return (
    <div
      role="status"
      className={cn(
        "flex items-center justify-center gap-2 px-4 py-2 text-sm font-medium",
        s.online ? "bg-secondary-light text-secondary-text" : "bg-gray-800 text-white",
      )}
    >
      {s.online ? <CloudUpload size={16} /> : <CloudOff size={16} />}
      <span>{s.online ? waiting : t("Pas de réseau. Tu peux continuer à noter.") + (n ? ` (${waiting})` : "")}</span>
      {s.online && n > 0 && (
        <button
          type="button"
          onClick={() => syncNow()}
          disabled={s.syncing}
          className="ml-1 inline-flex items-center gap-1 rounded-full bg-white/70 px-2.5 py-0.5 text-xs font-semibold"
        >
          <RefreshCw size={12} className={cn(s.syncing && "animate-spin")} />
          {s.syncing ? t("Envoi…") : t("Envoyer")}
        </button>
      )}
    </div>
  );
}
