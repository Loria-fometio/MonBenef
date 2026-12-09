"use client";

import type { Category } from "@/types";
import { cn } from "@/lib/utils";

export function CategoryPicker({
  categories,
  value,
  onSelect,
}: {
  categories: Category[];
  value: string | null;
  onSelect: (id: string) => void;
}) {
  return (
    <div role="radiogroup" aria-label="Catégorie" className="grid grid-cols-2 gap-2">
      {categories.map((c) => (
        <button
          type="button"
          key={c.id}
          role="radio"
          aria-checked={value === c.id}
          onClick={() => onSelect(c.id)}
          className={cn(
            "flex h-12 items-center gap-2 rounded-btn border px-3 text-left text-sm font-medium transition-colors",
            value === c.id ? "border-secondary bg-secondary-light text-secondary-text" : "border-line bg-white text-ink",
          )}
        >
          <span aria-hidden className="text-lg">{c.emoji}</span>
          <span className="leading-tight">{c.label}</span>
        </button>
      ))}
    </div>
  );
}
