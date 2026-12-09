"use client";

import { Languages } from "lucide-react";
import { getLang, LANGS, setLang, t } from "@/i18n";
import { cn } from "@/lib/utils";

/** Sélecteur de langue FR / EN */
export function LangSwitch({ light = false, className }: { light?: boolean; className?: string }) {
  const current = getLang();
  return (
    <div
      role="radiogroup"
      aria-label={t("Langue")}
      className={cn("inline-flex items-center gap-1 rounded-full p-1 text-sm font-semibold", light ? "bg-white/15 text-white" : "bg-line/60 text-ink-muted", className)}
    >
      <Languages size={16} className="ml-1.5 mr-0.5 opacity-80" aria-hidden />
      {LANGS.map((l) => (
        <button
          key={l.id}
          type="button"
          role="radio"
          aria-checked={current === l.id}
          aria-label={l.label}
          onClick={() => setLang(l.id)}
          className={cn(
            "rounded-full px-2.5 py-1 transition-colors",
            current === l.id ? (light ? "bg-white text-primary-dark" : "bg-white text-ink shadow-sm") : light ? "hover:bg-white/10" : "hover:text-ink",
          )}
        >
          {l.short}
        </button>
      ))}
    </div>
  );
}
