"use client";

import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import { CheckCircle2, AlertTriangle, XCircle } from "lucide-react";
import type { Profile } from "@/types";
import { store } from "@/lib/store";
import { cn } from "@/lib/utils";
import { LangProvider } from "@/components/LangProvider";

/* ---------- Toasts ---------- */

type ToastKind = "success" | "warning" | "error";
interface Toast {
  id: number;
  kind: ToastKind;
  message: string;
}

const ToastContext = createContext<(message: string, kind?: ToastKind) => void>(() => {});
export const useToast = () => useContext(ToastContext);

/* ---------- Session ---------- */

interface AuthState {
  profile: Profile | null;
  loading: boolean;
  refresh: () => Promise<void>;
}
const AuthContext = createContext<AuthState>({ profile: null, loading: true, refresh: async () => {} });
export const useAuth = () => useContext(AuthContext);

export function Providers({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const nextId = useRef(1);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(true);

  const show = useCallback((message: string, kind: ToastKind = "success") => {
    const id = nextId.current++;
    setToasts((t) => [...t, { id, kind, message }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 3500);
  }, []);

  const refresh = useCallback(async () => {
    try {
      setProfile(await store.getProfile());
    } catch {
      setProfile(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh]);

  // Hors-ligne : service worker en production uniquement (pas en dev ni dans l'aperçu)
  useEffect(() => {
    if (process.env.NODE_ENV !== "production" || process.env.NEXT_PUBLIC_PREVIEW === "1") return;
    if ("serviceWorker" in navigator) navigator.serviceWorker.register("/sw.js").catch(() => {});
  }, []);

  return (
    <AuthContext.Provider value={{ profile, loading, refresh }}>
      <ToastContext.Provider value={show}>
        <LangProvider>{children}</LangProvider>
        <div aria-live="polite" className="pointer-events-none fixed inset-x-0 top-3 z-50 mx-auto flex max-w-app flex-col gap-2 px-4">
          {toasts.map((t) => (
            <div
              key={t.id}
              role="status"
              className={cn(
                "flex items-start gap-2 rounded-btn px-4 py-3 text-base font-semibold text-white shadow-lg",
                t.kind === "success" && "bg-primary-dark",
                t.kind === "warning" && "bg-secondary-dark",
                t.kind === "error" && "bg-danger",
              )}
            >
              {t.kind === "success" && <CheckCircle2 size={20} className="mt-0.5 shrink-0" />}
              {t.kind === "warning" && <AlertTriangle size={20} className="mt-0.5 shrink-0" />}
              {t.kind === "error" && <XCircle size={20} className="mt-0.5 shrink-0" />}
              <span>{t.message}</span>
            </div>
          ))}
        </div>
      </ToastContext.Provider>
    </AuthContext.Provider>
  );
}
