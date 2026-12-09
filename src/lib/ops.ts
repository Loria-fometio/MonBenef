/**
 * Règles métier des types d'opération : effet sur le bénéfice et sur la caisse.
 * Toute la logique de calcul (tableau de bord, caisse, carnet de crédit) passe par ici.
 */
import { i18nFields, t } from "@/i18n";
import type { CustomerBalance, Customer, OpType, Summary, Transaction, Wallet } from "@/types";

export type OpGroup = "vente" | "depense" | "autre";

export interface OpInfo {
  label: string; // libellé long
  short: string; // badge
  /** +1 augmente le bénéfice, −1 le diminue, 0 neutre */
  profit: 1 | 0 | -1;
  /** +1 entre dans la poche, −1 sort, 0 ne bouge pas la caisse */
  cash: 1 | 0 | -1;
  group: OpGroup;
  needsCustomer?: boolean;
  categories?: boolean;
  help: string;
  tone: "green" | "orange" | "blue" | "gray" | "red";
}

export const OPS: Record<OpType, OpInfo> = {
  vente: { label: "Vente", short: "Vente", profit: 1, cash: 1, group: "vente", help: "Le client a payé.", tone: "green" },
  vente_credit: { label: "Vente à crédit", short: "Crédit", profit: 1, cash: 0, group: "autre", needsCustomer: true, help: "Le client paiera plus tard. Compte dans tes ventes, pas dans ta caisse.", tone: "green" },
  remboursement_client: { label: "Un client me rembourse", short: "Remboursé", profit: 0, cash: 1, group: "autre", needsCustomer: true, help: "Argent d'une vente à crédit déjà comptée.", tone: "blue" },
  depense: { label: "Dépense", short: "Dépense", profit: -1, cash: -1, group: "depense", categories: true, help: "Transport, loyer, ticket, salaire, frais…", tone: "orange" },
  achat_stock: { label: "Achat de stock", short: "Stock", profit: -1, cash: -1, group: "autre", help: "Marchandise ou matières achetées en gros pour revendre.", tone: "orange" },
  perte: { label: "Perte, invendu", short: "Perte", profit: -1, cash: 0, group: "autre", help: "Marchandise abîmée, volée ou jetée.", tone: "red" },
  retrait_perso: { label: "Pris pour la maison", short: "Maison", profit: 0, cash: -1, group: "autre", help: "Ration, école, santé… Ne baisse pas ton bénéfice.", tone: "gray" },
  apport: { label: "J'ajoute mon argent", short: "Apport", profit: 0, cash: 1, group: "autre", help: "Argent personnel mis dans le commerce. Ce n'est pas une vente.", tone: "gray" },
  epargne: { label: "Tontine, épargne", short: "Épargne", profit: 0, cash: -1, group: "autre", help: "Cotisation de tontine ou mise de côté.", tone: "blue" },
  tontine_recue: { label: "Tontine reçue", short: "Tontine", profit: 0, cash: 1, group: "autre", help: "Tu as « bouffé » la tontine.", tone: "blue" },
  pret_recu: { label: "Prêt reçu", short: "Prêt", profit: 0, cash: 1, group: "autre", help: "Microfinance, tontine ou famille. Ce n'est pas une vente.", tone: "blue" },
  remboursement_pret: { label: "Je rembourse un prêt", short: "Rembours.", profit: 0, cash: -1, group: "autre", help: "Les intérêts éventuels se notent à part, en dépense.", tone: "blue" },
  transfert: { label: "Transfert entre poches", short: "Transfert", profit: 0, cash: 0, group: "autre", help: "Ex : retrait MoMo en espèces. Les frais se notent en dépense.", tone: "gray" },
};

for (const op of Object.values(OPS)) i18nFields(op, ["label", "short", "help"]);

/** Ordre d'affichage des types derrière « Autre mouvement » */
export const OTHER_OPS: OpType[] = [
  "vente_credit",
  "remboursement_client",
  "achat_stock",
  "retrait_perso",
  "epargne",
  "transfert",
  "perte",
  "apport",
  "tontine_recue",
  "pret_recu",
  "remboursement_pret",
];

export const SALE_TYPES: OpType[] = ["vente", "vente_credit"];
export const OUT_TYPES: OpType[] = (Object.keys(OPS) as OpType[]).filter((t) => OPS[t].profit < 0);

export const WALLETS: { id: Wallet; label: string; short: string; color: string }[] = [
  { id: "especes", label: "Espèces", short: "Espèces", color: "#10B981" },
  { id: "momo", label: "MTN MoMo", short: "MoMo", color: "#F5C400" },
  { id: "om", label: "Orange Money", short: "OM", color: "#FF7900" },
];
i18nFields(WALLETS[0], ["label", "short"]);

export function walletLabel(w: Wallet | null | undefined): string {
  return WALLETS.find((x) => x.id === w)?.label ?? t("Espèces");
}

/** Les types qui ont une poche (tous sauf vente à crédit et perte) */
export function usesWallet(t: OpType) {
  return OPS[t].cash !== 0 || t === "transfert";
}

type Row = Pick<Transaction, "type" | "amount"> & Partial<Pick<Transaction, "wallet" | "to_wallet">>;

export function emptySummary(): Summary {
  return { ventes: 0, ventesCredit: 0, charges: 0, achatsStock: 0, benefice: 0, retraitsPerso: 0, epargne: 0, entrees: 0, sorties: 0, nb: 0 };
}

export function summarize(rows: Row[]): Summary {
  const s = emptySummary();
  for (const r of rows) {
    const op = OPS[r.type];
    if (!op) continue;
    s.nb++;
    if (op.profit > 0) s.ventes += r.amount;
    if (r.type === "vente_credit") s.ventesCredit += r.amount;
    if (r.type === "depense" || r.type === "perte") s.charges += r.amount;
    if (r.type === "achat_stock") s.achatsStock += r.amount;
    if (r.type === "retrait_perso") s.retraitsPerso += r.amount;
    if (r.type === "epargne") s.epargne += r.amount;
    if (op.cash > 0) s.entrees += r.amount;
    if (op.cash < 0) s.sorties += r.amount;
  }
  s.benefice = s.ventes - s.charges - s.achatsStock;
  return s;
}

/** Effet d'une opération sur le bénéfice (signé) */
export function profitEffect(r: Row): number {
  return (OPS[r.type]?.profit ?? 0) * r.amount;
}

/** Solde de chaque poche à partir de toutes les opérations */
export function walletBalances(rows: Row[]): Record<Wallet, number> {
  const b: Record<Wallet, number> = { especes: 0, momo: 0, om: 0 };
  for (const r of rows) {
    const from = r.wallet ?? "especes";
    if (r.type === "transfert") {
      b[from] -= r.amount;
      if (r.to_wallet) b[r.to_wallet] += r.amount;
      continue;
    }
    const cash = OPS[r.type]?.cash ?? 0;
    b[from] += cash * r.amount;
  }
  return b;
}

/** Carnet de crédit : ce que chaque client doit encore (méthode « premier vendu, premier remboursé ») */
export function customerBalances(customers: Customer[], rows: Transaction[]): CustomerBalance[] {
  return customers
    .map((c) => {
      const mine = rows
        .filter((r) => r.customer_id === c.id && (r.type === "vente_credit" || r.type === "remboursement_client"))
        .sort((a, b) => a.occurred_at.localeCompare(b.occurred_at));
      const credits = mine.filter((r) => r.type === "vente_credit");
      let repaid = mine.filter((r) => r.type === "remboursement_client").reduce((s, r) => s + r.amount, 0);
      const owed = credits.reduce((s, r) => s + r.amount, 0) - repaid;
      let oldestUnpaid: string | null = null;
      for (const cr of credits) {
        if (repaid >= cr.amount) {
          repaid -= cr.amount;
          continue;
        }
        oldestUnpaid = cr.occurred_at;
        break;
      }
      return { ...c, owed, oldestUnpaid: owed > 0 ? oldestUnpaid : null, lastActivity: mine.at(-1)?.occurred_at ?? null };
    })
    .sort((a, b) => {
      if ((a.owed > 0) !== (b.owed > 0)) return a.owed > 0 ? -1 : 1;
      return (a.oldestUnpaid ?? a.lastActivity ?? "").localeCompare(b.oldestUnpaid ?? b.lastActivity ?? "");
    });
}

/** Lien WhatsApp avec un message de rappel prérempli */
export function whatsappReminder(name: string, phone: string | null, owed: string): string {
  const text = t("Bonjour {name}, j'espère que tu vas bien. Petit rappel : il reste {owed} à régler pour tes achats. Merci beaucoup !", { name, owed });
  const digits = (phone ?? "").replace(/[^\d]/g, "");
  const intl = digits.length === 9 ? `237${digits}` : digits;
  return `https://wa.me/${intl}?text=${encodeURIComponent(text)}`;
}
