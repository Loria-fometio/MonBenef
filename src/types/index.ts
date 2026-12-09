/** Types d'opération : chacun a une règle claire (voir src/lib/ops.ts) */
export type OpType =
  | "vente" // vente payée
  | "vente_credit" // vente à crédit (crée une dette client)
  | "remboursement_client" // un client rembourse sa dette
  | "depense" // charge (transport, loyer, ticket, salaire, frais...)
  | "achat_stock" // achat de marchandise ou matières en gros
  | "perte" // perte, invendu, avarie
  | "retrait_perso" // argent pris pour la maison
  | "apport" // argent personnel mis dans le commerce
  | "epargne" // cotisation tontine / épargne
  | "tontine_recue" // cagnotte de tontine reçue
  | "pret_recu" // prêt reçu (microfinance, tontine, famille)
  | "remboursement_pret" // remboursement d'un prêt
  | "transfert"; // transfert entre poches (ex : retrait MoMo en espèces)

/** Compatibilité : ancien nom */
export type TransactionType = OpType;

export type Wallet = "especes" | "momo" | "om";
export type Period = "day" | "week" | "month";

export interface Transaction {
  id: string;
  user_id: string;
  type: OpType;
  amount: number;
  category: string | null;
  category_detail?: string | null; // précision quand la catégorie est « Autre » (ex : « Réparation balance »)
  description: string | null;
  wallet: Wallet | null; // poche concernée (source pour un transfert)
  to_wallet: Wallet | null; // poche de destination (transfert)
  customer_id: string | null;
  occurred_at: string; // date de l'opération (ISO), choisie par l'utilisatrice
  created_at: string; // date de saisie (ISO)
}

export interface NewTransaction {
  type: OpType;
  amount: number;
  category?: string | null;
  category_detail?: string | null;
  description?: string | null;
  wallet?: Wallet | null;
  to_wallet?: Wallet | null;
  customer_id?: string | null;
  occurred_at?: string;
}

export type TransactionPatch = Partial<Omit<NewTransaction, "type">> & { type?: OpType };

export interface Customer {
  id: string;
  user_id: string;
  name: string;
  phone: string | null;
  created_at: string;
}

export interface CustomerBalance extends Customer {
  owed: number; // ce que le client doit encore
  oldestUnpaid: string | null; // date de la plus ancienne vente à crédit non soldée
  lastActivity: string | null;
}

export interface Budget {
  id: string;
  user_id: string;
  amount: number;
  period: Period;
  created_at: string;
}

export interface Summary {
  ventes: number; // ventes payées + à crédit
  ventesCredit: number;
  charges: number; // dépenses + pertes
  achatsStock: number;
  benefice: number; // ventes − charges − achats de stock
  retraitsPerso: number;
  epargne: number;
  entrees: number; // argent entré dans les poches
  sorties: number; // argent sorti des poches
  nb: number;
}

export interface Profile {
  id: string;
  name: string;
  email: string | null;
  phone: string | null;
}

export interface TransactionFilters {
  types?: OpType[]; // vide ou absent = tous
  start?: Date; // inclusif
  end?: Date; // exclusif
  customerId?: string;
  wallet?: Wallet;
}

export interface Category {
  id: string;
  label: string;
}
