/**
 * Conseils budget : statistiques envoyées à l'IA + conseils de secours sans IA.
 * Les schémas de validation (zod) utilisés par la route serveur sont dans advice-schema.ts.
 */
import type { Budget, Period, Transaction } from "@/types";
import { EXPENSE_CATEGORIES, addDays, budgetProgress, doualaParts, formatFCFA, periodRange, startOfDay } from "@/lib/utils";

/* ---------- Statistiques (aucune donnée personnelle : que des montants) ---------- */

export interface Stats {
  jours: number;
  joursActifs: number;
  ventes: number;
  depenses: number;
  benefice: number;
  margePct: number | null;
  semaineVentes: number;
  semaineDepenses: number;
  semainePrecedenteBenefice: number;
  semaineBenefice: number;
  depensesParCategorie: { categorie: string; montant: number; pct: number }[];
  beneficeParJourSemaine: { jour: string; beneficeMoyen: number }[];
  budgets: { periode: "jour" | "semaine" | "mois"; plafond: number; depense: number; pct: number }[];
}

export type AdviceType = "economie" | "budget" | "ventes" | "alerte" | "bravo";

export interface Advice {
  resume: string;
  conseils: { titre: string; detail: string; type: AdviceType }[];
}

const WEEKDAYS = ["Dimanche", "Lundi", "Mardi", "Mercredi", "Jeudi", "Vendredi", "Samedi"];
const PERIOD_FR: Record<Period, "jour" | "semaine" | "mois"> = { day: "jour", week: "semaine", month: "mois" };

/** Calcule les statistiques des 30 derniers jours à partir des transactions */
export function computeStats(transactions: Transaction[], budgets: Budget[], now = new Date()): Stats {
  const jours = 30;
  const start = addDays(startOfDay(now), -(jours - 1));
  const inRange = transactions.filter((t) => new Date(t.created_at) >= start);
  const sum = (list: Transaction[], type: "vente" | "depense") =>
    list.filter((t) => t.type === type).reduce((s, t) => s + t.amount, 0);

  const ventes = sum(inRange, "vente");
  const depenses = sum(inRange, "depense");
  const benefice = ventes - depenses;

  const week = periodRange("week", now);
  const prevWeekStart = addDays(week.start, -7);
  const thisWeek = transactions.filter((t) => new Date(t.created_at) >= week.start && new Date(t.created_at) < week.end);
  const prevWeek = transactions.filter((t) => new Date(t.created_at) >= prevWeekStart && new Date(t.created_at) < week.start);

  const byCat = new Map<string, number>();
  for (const t of inRange) if (t.type === "depense") byCat.set(t.category ?? "autre", (byCat.get(t.category ?? "autre") ?? 0) + t.amount);
  const depensesParCategorie = [...byCat.entries()]
    .sort((a, b) => b[1] - a[1])
    .map(([id, montant]) => ({
      categorie: EXPENSE_CATEGORIES.find((c) => c.id === id)?.label ?? "Autre",
      montant,
      pct: depenses > 0 ? Math.round((montant / depenses) * 100) : 0,
    }));

  const dayTotals = new Map<string, number>();
  for (const t of inRange) {
    const key = startOfDay(new Date(t.created_at)).toISOString();
    dayTotals.set(key, (dayTotals.get(key) ?? 0) + (t.type === "vente" ? t.amount : -t.amount));
  }
  const perWeekday = new Map<number, number[]>();
  for (const [key, total] of dayTotals) {
    const wd = doualaParts(new Date(key)).weekday;
    perWeekday.set(wd, [...(perWeekday.get(wd) ?? []), total]);
  }
  const beneficeParJourSemaine = [1, 2, 3, 4, 5, 6, 0]
    .filter((wd) => perWeekday.has(wd))
    .map((wd) => {
      const list = perWeekday.get(wd)!;
      return { jour: WEEKDAYS[wd], beneficeMoyen: Math.round(list.reduce((s, v) => s + v, 0) / list.length / 50) * 50 };
    });

  const budgetStats = budgets.map((b) => {
    const { start: s, end: e } = periodRange(b.period, now);
    const depense = transactions
      .filter((t) => t.type === "depense" && new Date(t.created_at) >= s && new Date(t.created_at) < e)
      .reduce((acc, t) => acc + t.amount, 0);
    return { periode: PERIOD_FR[b.period], plafond: b.amount, depense, pct: budgetProgress(depense, b.amount) };
  });

  return {
    jours,
    joursActifs: dayTotals.size,
    ventes,
    depenses,
    benefice,
    margePct: ventes > 0 ? Math.round((benefice / ventes) * 100) : null,
    semaineVentes: sum(thisWeek, "vente"),
    semaineDepenses: sum(thisWeek, "depense"),
    semaineBenefice: sum(thisWeek, "vente") - sum(thisWeek, "depense"),
    semainePrecedenteBenefice: sum(prevWeek, "vente") - sum(prevWeek, "depense"),
    depensesParCategorie,
    beneficeParJourSemaine,
    budgets: budgetStats,
  };
}

/* ---------- Conseils de secours (règles simples, sans IA) ---------- */

export function ruleBasedAdvice(s: Stats): Advice {
  const conseils: Advice["conseils"] = [];
  const f = (n: number) => formatFCFA(n);

  if (s.joursActifs === 0) {
    return {
      resume: "Tu n'as encore rien enregistré ces 30 derniers jours.",
      conseils: [
        { titre: "Note chaque vente", detail: "Après chaque client, appuie sur « + » et tape le montant. En une semaine, tu verras ton vrai bénéfice.", type: "ventes" },
        { titre: "Note aussi tes achats", detail: "Plantains, huile, charbon, transport : chaque dépense compte. Sans elles, le bénéfice affiché est trop beau.", type: "economie" },
        { titre: "Fixe un budget", detail: "Dans l'onglet Budget, mets un plafond de dépenses pour la semaine. L'appli te prévient à 80 %.", type: "budget" },
      ],
    };
  }

  for (const b of s.budgets) {
    if (b.pct >= 100)
      conseils.push({ titre: `Budget du ${b.periode} dépassé`, detail: `Tu as dépensé ${f(b.depense)} pour un plafond de ${f(b.plafond)}. Évite les achats non urgents jusqu'à la fin du ${b.periode}.`, type: "alerte" });
    else if (b.pct >= 80)
      conseils.push({ titre: `Budget du ${b.periode} presque atteint`, detail: `Il te reste ${f(b.plafond - b.depense)} (${b.pct} % utilisé). Achète seulement ce qui sert à vendre.`, type: "budget" });
  }

  if (s.benefice < 0) {
    conseils.push({ titre: "Tu dépenses plus que tu vends", detail: `Sur 30 jours : ventes ${f(s.ventes)}, dépenses ${f(s.depenses)}. Vérifie tes prix ou réduis tes achats.`, type: "alerte" });
  } else if (s.margePct !== null && s.margePct < 25) {
    conseils.push({ titre: "Ta marge est faible", detail: `Tu gardes ${s.margePct} % de ce que tu vends. Une petite hausse de prix (25 ou 50 FCFA par portion) peut beaucoup changer ton bénéfice.`, type: "ventes" });
  } else if (s.margePct !== null) {
    conseils.push({ titre: "Bonne marge, continue", detail: `Tu gardes ${s.margePct} % de ce que tu vends, soit ${f(s.benefice)} de bénéfice en 30 jours. Pense à mettre une partie de côté.`, type: "bravo" });
  }

  const top = s.depensesParCategorie[0];
  if (top && top.pct >= 50) {
    conseils.push({ titre: `${top.categorie} : ${top.pct} % des dépenses`, detail: `C'est ton plus gros poste (${f(top.montant)} en 30 jours). Acheter en plus grande quantité ou comparer les vendeurs peut faire baisser ce coût.`, type: "economie" });
  }

  if (s.beneficeParJourSemaine.length >= 3) {
    const sorted = [...s.beneficeParJourSemaine].sort((a, b) => b.beneficeMoyen - a.beneficeMoyen);
    const best = sorted[0];
    const worst = sorted[sorted.length - 1];
    conseils.push({ titre: `Le ${best.jour.toLowerCase()} est ton meilleur jour`, detail: `En moyenne ${f(best.beneficeMoyen)} de bénéfice, contre ${f(worst.beneficeMoyen)} le ${worst.jour.toLowerCase()}. Prépare plus de marchandise le ${best.jour.toLowerCase()}.`, type: "ventes" });
  }

  if (s.budgets.length === 0) {
    const suggestion = Math.round((s.depenses / s.jours) * 7 / 500) * 500;
    if (suggestion > 0)
      conseils.push({ titre: "Fixe un budget de la semaine", detail: `Tu dépenses environ ${f(suggestion)} par semaine. Mets ce montant comme plafond dans l'onglet Budget pour être prévenue avant de dépasser.`, type: "budget" });
  }

  const evolution = s.semaineBenefice - s.semainePrecedenteBenefice;
  const resume =
    s.benefice >= 0
      ? `En 30 jours, tu as gagné ${f(s.benefice)} de bénéfice. ${evolution >= 0 ? "Cette semaine va mieux que la précédente." : "Cette semaine est un peu moins bonne que la précédente."}`
      : `En 30 jours, tu as perdu ${f(-s.benefice)}. Regardons où part l'argent.`;

  return { resume, conseils: conseils.slice(0, 4) };
}
