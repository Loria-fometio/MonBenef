import { TrendingUp } from "lucide-react";
import { cn } from "@/lib/utils";

export function Logo({ light = false, size = "md" }: { light?: boolean; size?: "md" | "lg" }) {
  return (
    <div className="flex items-center gap-2">
      <span className={cn("flex items-center justify-center rounded-btn", light ? "bg-white/20 text-white" : "bg-primary text-white", size === "lg" ? "h-12 w-12" : "h-9 w-9")}>
        <TrendingUp size={size === "lg" ? 28 : 22} strokeWidth={2.5} />
      </span>
      <span className={cn("font-bold tracking-tight", light ? "text-white" : "text-ink", size === "lg" ? "text-3xl" : "text-xl")}>
        Mon<span className={light ? "text-primary-light" : "text-primary"}>Benef</span>
      </span>
    </div>
  );
}
