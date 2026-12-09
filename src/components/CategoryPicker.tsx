"use client";

import { Check } from "lucide-react";
import type { Category } from "@/types";
import { cn } from "@/lib/utils";

/** Sélection d'une ou plusieurs catégories (une dépense peut être répartie). */
export function CategoryPicker({
  categories,
  selected,
  onToggle,
}: {
  categories: Category[];
  selected: string[];
  onToggle: (id: string) => void;
}) {
  return (
    <div role="group" aria-label="Catégories" className="grid grid-cols-2 gap-2">
      {categories.map((c) => {
        const on = selected.includes(c.id);
        return (
          <button
            type="button"
            key={c.id}
            role="checkbox"
            aria-checked={on}
            onClick={() => onToggle(c.id)}
            className={cn(
              "relative flex h-12 items-center gap-2 rounded-btn border px-3 text-left text-sm font-medium transition-colors",
              on ? "border-secondary bg-secondary-light text-secondary-text" : "border-line bg-white text-ink",
            )}
          >
            <span aria-hidden className="text-lg">{c.emoji}</span>
            <span className="flex-1 leading-tight">{c.label}</span>
            {on && <Check size={18} className="shrink-0 text-secondary-dark" />}
          </button>
        );
      })}
    </div>
  );
}
