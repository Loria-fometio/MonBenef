export type TransactionType = "vente" | "depense";
export type Period = "day" | "week" | "month";

export interface Transaction {
  id: string;
  user_id: string;
  type: TransactionType;
  amount: number;
  category: string | null;
  description: string | null;
  created_at: string; // ISO
}

export interface NewTransaction {
  type: TransactionType;
  amount: number;
  category?: string | null;
  description?: string | null;
}

export interface Budget {
  id: string;
  user_id: string;
  amount: number;
  period: Period;
  created_at: string;
}

export interface Summary {
  total_ventes: number;
  total_depenses: number;
  benefice: number;
  nb_transactions: number;
}

export interface Profile {
  id: string;
  name: string;
  email: string | null;
  phone: string | null;
}

export interface TransactionFilters {
  type?: TransactionType | "all";
  start?: Date; // inclusif
  end?: Date; // exclusif
}

export interface Category {
  id: string;
  label: string;
  emoji: string;
}
