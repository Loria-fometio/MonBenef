"use client";


import { t } from "@/i18n";
import type { Period } from "@/types";
import { PERIOD_LABELS, cn } from "@/lib/utils";

export function PeriodSelector({ activePeriod, onChange }: { activePeriod: Period; onChange: (p: Period) => void }) {
  return (
    <div role="tablist" aria-label={t("Période")} className="grid grid-cols-3 gap-1 rounded-btn bg-line/60 p-1">
      {(Object.keys(PERIOD_LABELS) as Period[]).map((p) => (
        <button
          key={p}
          role="tab"
          aria-selected={activePeriod === p}
          onClick={() => onChange(p)}
          className={cn(
            "h-10 rounded-[10px] text-sm font-semibold transition-colors",
            activePeriod === p ? "bg-white text-ink shadow-sm" : "text-ink-muted",
          )}
        >
          {PERIOD_LABELS[p]}
        </button>
      ))}
    </div>
  );
}
