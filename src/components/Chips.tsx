"use client";

import { cn } from "@/lib/utils";

/** Rangée de choix en pastilles (poche, date…) */
export function Chips<T extends string>({
  options,
  value,
  onChange,
  label,
}: {
  options: { id: T; label: React.ReactNode }[];
  value: T;
  onChange: (v: T) => void;
  label: string;
}) {
  return (
    <div role="radiogroup" aria-label={label} className="flex flex-wrap gap-2">
      {options.map((o) => (
        <button
          key={o.id}
          type="button"
          role="radio"
          aria-checked={value === o.id}
          onClick={() => onChange(o.id)}
          className={cn(
            "flex h-10 items-center gap-1.5 rounded-full border px-4 text-sm font-medium",
            value === o.id ? "border-primary bg-primary-light text-primary-text" : "border-line bg-white text-ink-muted",
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}
