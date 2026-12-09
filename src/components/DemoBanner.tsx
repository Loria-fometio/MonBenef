import { isDemoMode } from "@/lib/store";

export function DemoBanner() {
  if (!isDemoMode) return null;
  return (
    <div className="bg-accent/10 px-4 py-1.5 text-center text-xs font-medium text-accent">
      Mode démo : les données restent sur cet appareil
    </div>
  );
}
