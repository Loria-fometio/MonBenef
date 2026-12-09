"use client";


import { t } from "@/i18n";
import { Check } from "lucide-react";
import type { Category } from "@/types";
import { CategoryIcon } from "@/components/icons";
import { cn } from "@/lib/utils";

/** Sélection d'une ou plusieurs catégories (une dépense peut être répartie) */
export function CategoryPicker({
  categories,
  selected,
  onToggle,
  single = false,
}: {
  categories: Category[];
  selected: string[];
  onToggle: (id: string) => void;
  single?: boolean;
}) {
  return (
    <div role={single ? "radiogroup" : "group"} aria-label={t("Catégories")} className="grid grid-cols-2 gap-2">
      {categories.map((c) => {
        const on = selected.includes(c.id);
        return (
          <button
            type="button"
            key={c.id}
            role={single ? "radio" : "checkbox"}
            aria-checked={on}
            onClick={() => onToggle(c.id)}
            className={cn(
              "flex h-12 items-center gap-2 rounded-btn border px-3 text-left text-sm font-medium transition-colors",
              on ? "border-secondary bg-secondary-light text-secondary-text" : "border-line bg-white text-ink",
            )}
          >
            <CategoryIcon id={c.id} className={on ? "text-secondary-dark" : "text-ink-muted"} />
            <span className="flex-1 leading-tight">{c.label}</span>
            {on && <Check size={18} className="shrink-0 text-secondary-dark" />}
          </button>
        );
      })}
    </div>
  );
}
