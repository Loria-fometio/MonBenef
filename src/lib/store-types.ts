import type { Budget, NewTransaction, Period, Profile, Summary, Transaction, TransactionFilters } from "@/types";

export interface Credentials {
  identifier: string; // numéro de téléphone ou email
  password: string;
}

export interface DailyPoint {
  date: Date; // minuit (Douala)
  ventes: number;
  depenses: number;
  benefice: number;
}

export interface TransactionPage {
  items: Transaction[];
  total: number; // nombre de transactions correspondant aux filtres
  sumVentes: number;
  sumDepenses: number;
}

export interface Store {
  getProfile(): Promise<Profile | null>;
  signUp(input: Credentials & { name: string }): Promise<void>;
  signIn(input: Credentials): Promise<void>;
  signOut(): Promise<void>;
  updateName(name: string): Promise<void>;

  addTransaction(t: NewTransaction): Promise<Transaction>;
  /** Enregistre plusieurs lignes d'un coup (dépense répartie sur plusieurs catégories) */
  addTransactions(lines: NewTransaction[]): Promise<Transaction[]>;
  deleteTransaction(id: string): Promise<void>;
  listTransactions(filters: TransactionFilters, page: number, pageSize: number): Promise<TransactionPage>;
  getSummary(start: Date, end: Date): Promise<Summary>;
  getDaily(start: Date, days: number): Promise<DailyPoint[]>;

  getBudgets(): Promise<Budget[]>;
  saveBudget(period: Period, amount: number): Promise<void>;
  deleteBudget(period: Period): Promise<void>;
}

export class UserError extends Error {}
