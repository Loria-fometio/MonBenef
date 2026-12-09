/** Icônes Lucide des types d'opération et des catégories (cohérentes avec la charte graphique) */
import {
  ArrowLeftRight,
  ArrowUpFromLine,
  Banknote,
  Bike,
  Box,
  CirclePlus,
  CookingPot,
  HandCoins,
  House,
  Landmark,
  NotebookPen,
  Package,
  PackageX,
  PiggyBank,
  Receipt,
  Scale,
  ShoppingBag,
  Smartphone,
  Store,
  Ticket,
  UserRound,
  Users,
  Wheat,
  Zap,
  type LucideIcon,
} from "lucide-react";
import type { OpType } from "@/types";
import { OPS, type OpInfo } from "@/lib/ops";
import { cn } from "@/lib/utils";

export const OP_ICONS: Record<OpType, LucideIcon> = {
  vente: Banknote,
  vente_credit: NotebookPen,
  remboursement_client: HandCoins,
  depense: Receipt,
  achat_stock: Package,
  perte: PackageX,
  retrait_perso: House,
  apport: CirclePlus,
  epargne: PiggyBank,
  tontine_recue: Users,
  pret_recu: Landmark,
  remboursement_pret: ArrowUpFromLine,
  transfert: ArrowLeftRight,
};

export const CATEGORY_ICONS: Record<string, LucideIcon> = {
  matieres_premieres: Wheat,
  transport: Bike,
  emballage: ShoppingBag,
  loyer: Store,
  ticket: Ticket,
  salaire: UserRound,
  electricite: Zap,
  frais: Smartphone,
  equipement: CookingPot,
  autre: Box,
  ecart_caisse: Scale,
};

export function CategoryIcon({ id, size = 20, className }: { id: string | null; size?: number; className?: string }) {
  const Icon = (id && CATEGORY_ICONS[id]) || Box;
  return <Icon size={size} className={className} aria-hidden />;
}

export const TONE_CLASSES: Record<OpInfo["tone"], string> = {
  green: "bg-primary-light text-primary-dark",
  orange: "bg-secondary-light text-secondary-dark",
  blue: "bg-accent/10 text-accent",
  gray: "bg-line/70 text-ink-muted",
  red: "bg-red-50 text-danger",
};

/** Pastille ronde : icône de la catégorie pour une dépense, sinon icône du type */
export function OpBadgeIcon({ type, category, size = 40 }: { type: OpType; category?: string | null; size?: number }) {
  const op = OPS[type];
  const Icon = type === "depense" && category ? CATEGORY_ICONS[category] ?? Receipt : OP_ICONS[type];
  return (
    <span
      className={cn("flex shrink-0 items-center justify-center rounded-full", TONE_CLASSES[op.tone])}
      style={{ width: size, height: size }}
      aria-hidden
    >
      <Icon size={Math.round(size / 2)} />
    </span>
  );
}
