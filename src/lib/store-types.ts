import type {
  Budget,
  Customer,
  CustomerBalance,
  NewTransaction,
  Period,
  Profile,
  Summary,
  Transaction,
  TransactionFilters,
  TransactionPatch,
  Wallet,
} from "@/types";

export interface Credentials {
  identifier: string; // numéro de téléphone ou email
  password: string;
}

export interface DailyPoint {
  date: Date; // minuit (Douala)
  ventes: number;
  depenses: number; // charges + pertes + achats de stock
  benefice: number;
}

export interface TransactionPage {
  items: Transaction[];
  total: number; // nombre d'opérations correspondant aux filtres
  summary: Summary; // totaux de toutes les opérations filtrées
}

export interface Store {
  getProfile(): Promise<Profile | null>;
  signUp(input: Credentials & { name: string }): Promise<void>;
  signIn(input: Credentials): Promise<void>;
  signOut(): Promise<void>;
  updateName(name: string): Promise<void>;

  /** Enregistre une ou plusieurs lignes d'un coup (ex : dépense répartie sur plusieurs catégories) */
  addTransactions(lines: NewTransaction[]): Promise<Transaction[]>;
  updateTransaction(id: string, patch: TransactionPatch): Promise<void>;
  deleteTransaction(id: string): Promise<void>;
  getTransaction(id: string): Promise<Transaction | null>;
  listTransactions(filters: TransactionFilters, page: number, pageSize: number): Promise<TransactionPage>;
  getSummary(start: Date, end: Date): Promise<Summary>;
  getDaily(start: Date, days: number): Promise<DailyPoint[]>;
  /** Solde actuel de chaque poche (toutes opérations jusqu'à `until`, maintenant par défaut) */
  getBalances(until?: Date): Promise<Record<Wallet, number>>;

  listCustomers(): Promise<CustomerBalance[]>;
  addCustomer(name: string, phone?: string | null): Promise<Customer>;

  getBudgets(): Promise<Budget[]>;
  saveBudget(period: Period, amount: number): Promise<void>;
  deleteBudget(period: Period): Promise<void>;
}

export class UserError extends Error {}
