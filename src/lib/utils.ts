import { i18nRecord, i18nFields, locale } from "@/i18n";
import type { Category, Period } from "@/types";

export function cn(...classes: (string | false | null | undefined)[]) {
  return classes.filter(Boolean).join(" ");
}

/* ---------- Monnaie ---------- */

/** 23000 -> "23 000 FCFA" (pas de décimales, espace comme séparateur de milliers) */
export function formatFCFA(value: number, withUnit = true): string {
  const rounded = Math.round(value);
  const sign = rounded < 0 ? "−" : "";
  const digits = Math.abs(rounded)
    .toString()
    .replace(/\B(?=(\d{3})+(?!\d))/g, " ");
  return `${sign}${digits}${withUnit ? " FCFA" : ""}`;
}

/** Parse une saisie utilisateur ("2 500", "2500") en entier positif, ou null. */
export function parseAmount(input: string): number | null {
  const cleaned = input.replace(/[\s ]/g, "").replace(",", ".");
  if (!/^\d+(\.\d+)?$/.test(cleaned)) return null;
  const n = Math.round(Number(cleaned));
  return Number.isFinite(n) && n >= 1 ? n : null;
}

/* ---------- Dates (fuseau Africa/Douala = UTC+1, sans heure d'été) ---------- */

const DOUALA_OFFSET_MS = 60 * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;

/** Composantes calendaires (y, m 0-11, d) d'un instant, vues depuis Douala */
export function doualaParts(date: Date) {
  const shifted = new Date(date.getTime() + DOUALA_OFFSET_MS);
  return {
    y: shifted.getUTCFullYear(),
    m: shifted.getUTCMonth(),
    d: shifted.getUTCDate(),
    weekday: shifted.getUTCDay(), // 0 = dimanche
  };
}

/** Instant correspondant à 00h00 (heure de Douala) du jour y-m-d */
export function doualaMidnight(y: number, m: number, d: number): Date {
  return new Date(Date.UTC(y, m, d) - DOUALA_OFFSET_MS);
}

export function startOfDay(date: Date): Date {
  const { y, m, d } = doualaParts(date);
  return doualaMidnight(y, m, d);
}

export function addDays(date: Date, days: number): Date {
  return new Date(date.getTime() + days * DAY_MS);
}

/** Plage [start, end[ de la période courante (jour, semaine lun-dim, mois) */
export function periodRange(period: Period, now = new Date()): { start: Date; end: Date } {
  const { y, m, d, weekday } = doualaParts(now);
  if (period === "day") {
    const start = doualaMidnight(y, m, d);
    return { start, end: addDays(start, 1) };
  }
  if (period === "week") {
    const diffToMonday = (weekday + 6) % 7;
    const start = doualaMidnight(y, m, d - diffToMonday);
    return { start, end: addDays(start, 7) };
  }
  return { start: doualaMidnight(y, m, 1), end: doualaMidnight(y, m + 1, 1) };
}

/** "2026-12-09" (date locale Douala) -> instant de minuit à Douala */
export function dateInputToDate(value: string): Date | undefined {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) return undefined;
  return doualaMidnight(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
}

export function toDateInput(date: Date): string {
  const { y, m, d } = doualaParts(date);
  return `${y}-${String(m + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
}

const TZ = "Africa/Douala";

export function formatDateTime(iso: string): string {
  return new Intl.DateTimeFormat(locale(), {
    timeZone: TZ,
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(iso));
}

export function formatDayLabel(date: Date, long = false): string {
  return new Intl.DateTimeFormat(locale(), {
    timeZone: TZ,
    ...(long ? { weekday: "long", day: "numeric", month: "long" } : { weekday: "short" }),
  }).format(date);
}

export function formatShortDate(date: Date): string {
  return new Intl.DateTimeFormat(locale(), { timeZone: TZ, day: "numeric", month: "numeric" }).format(date);
}

/* ---------- Calculs métier ---------- */

export function marginRate(ventes: number, benefice: number): number | null {
  if (ventes <= 0) return null;
  return Math.round((benefice / ventes) * 100);
}

export function budgetProgress(spent: number, budget: number): number {
  if (budget <= 0) return 0;
  return Math.round((spent / budget) * 100);
}

export type BudgetLevel = "ok" | "warning" | "over";

export function budgetLevel(progress: number): BudgetLevel {
  if (progress >= 100) return "over";
  if (progress >= 80) return "warning";
  return "ok";
}

export const PERIOD_LABELS: Record<Period, string> = i18nRecord({
  day: "Aujourd'hui",
  week: "Semaine",
  month: "Mois",
});

export const PERIOD_BUDGET_LABELS: Record<Period, string> = i18nRecord({
  day: "Budget du jour",
  week: "Budget de la semaine",
  month: "Budget du mois",
});

/* ---------- Catégories de dépenses prédéfinies ---------- */

export const EXPENSE_CATEGORIES: Category[] = [
  { id: "matieres_premieres", label: "Matières premières" },
  { id: "transport", label: "Transport" },
  { id: "emballage", label: "Emballage" },
  { id: "loyer", label: "Loyer" },
  { id: "ticket", label: "Ticket du marché" },
  { id: "salaire", label: "Salaire" },
  { id: "electricite", label: "Électricité, eau" },
  { id: "frais", label: "Frais MoMo, OM" },
  { id: "equipement", label: "Équipement" },
  { id: "autre", label: "Autre" },
];

/** Catégories techniques, non proposées dans le sélecteur */
const HIDDEN_CATEGORIES: Category[] = [{ id: "ecart_caisse", label: "Écart de caisse" }];
for (const c of [...EXPENSE_CATEGORIES, ...HIDDEN_CATEGORIES]) i18nFields(c, ["label"]);

function findCategory(id: string | null) {
  return [...EXPENSE_CATEGORIES, ...HIDDEN_CATEGORIES].find((c) => c.id === id);
}

export function categoryLabel(id: string | null): string | null {
  if (!id) return null;
  return findCategory(id)?.label ?? id;
}

/** Libellé affiché d'une opération : la précision saisie remplace « Autre » */
export function txCategoryLabel(t: { category: string | null; category_detail?: string | null }): string | null {
  if (t.category === "autre" && t.category_detail) return t.category_detail;
  return categoryLabel(t.category);
}


/* ---------- Date d'une opération ---------- */

/** Date choisie (minuit Douala) + heure actuelle ; une date passée reçoit l'heure de saisie, plafonnée à maintenant */
export function occurredAt(day: Date, now = new Date()): string {
  const timeOfDay = now.getTime() - startOfDay(now).getTime();
  const at = new Date(startOfDay(day).getTime() + timeOfDay);
  return (at > now ? now : at).toISOString();
}

/* ---------- Identifiants (téléphone ou email) ---------- */

/**
 * Normalise un numéro camerounais : "6 90 12 34 56", "+237690123456", "00237..." -> "237690123456".
 * Retourne null si ce n'est pas un numéro valide (9 chiffres commençant par 2 ou 6).
 */
export function normalizeCameroonPhone(input: string): string | null {
  let digits = input.replace(/[^\d]/g, "");
  if (digits.startsWith("00237")) digits = digits.slice(5);
  else if (digits.startsWith("237") && digits.length === 12) digits = digits.slice(3);
  if (!/^[26]\d{8}$/.test(digits)) return null;
  return `237${digits}`;
}

export function isEmail(input: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(input.trim());
}

export function formatPhone(normalized: string | null): string {
  if (!normalized) return "";
  const local = normalized.replace(/^237/, "");
  return `+237 ${local.replace(/(\d)(\d{2})(\d{2})(\d{2})(\d{2})/, "$1 $2 $3 $4 $5")}`;
}
