/**
 * Conseils budget : statistiques envoyées à l'IA + conseils de secours sans IA.
 * Les schémas de validation (zod) utilisés par la route serveur sont dans advice-schema.ts.
 */
import type { Budget, Period, Transaction } from "@/types";
import { SALE_TYPES, profitEffect, summarize } from "@/lib/ops";
import { addDays, budgetProgress, categoryLabel, doualaParts, formatFCFA, periodRange, startOfDay } from "@/lib/utils";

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
  achatsStock: number;
  retraitsPerso: number;
  epargne: number;
  onMeDoit: number;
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

/** Calcule les statistiques des 30 derniers jours à partir des opérations */
export function computeStats(transactions: Transaction[], budgets: Budget[], onMeDoit = 0, now = new Date()): Stats {
  const jours = 30;
  const start = addDays(startOfDay(now), -(jours - 1));
  const at = (t: Transaction) => new Date(t.occurred_at);
  const inRange = transactions.filter((t) => at(t) >= start);
  const s30 = summarize(inRange);

  const week = periodRange("week", now);
  const prevWeekStart = addDays(week.start, -7);
  const thisWeek = summarize(transactions.filter((t) => at(t) >= week.start && at(t) < week.end));
  const prevWeek = summarize(transactions.filter((t) => at(t) >= prevWeekStart && at(t) < week.start));

  const depenses = s30.charges + s30.achatsStock;
  const byCat = new Map<string, number>();
  for (const t of inRange) {
    const key = t.type === "depense" ? (t.category === "autre" && t.category_detail ? `autre:${t.category_detail}` : t.category ?? "autre") : t.type === "achat_stock" ? "__stock" : t.type === "perte" ? "__perte" : null;
    if (key) byCat.set(key, (byCat.get(key) ?? 0) + t.amount);
  }
  const depensesParCategorie = [...byCat.entries()]
    .sort((a, b) => b[1] - a[1])
    .map(([id, montant]) => ({
      categorie: id === "__stock" ? "Achats de stock" : id === "__perte" ? "Pertes et invendus" : id.startsWith("autre:") ? id.slice(6) : categoryLabel(id) ?? "Autre",
      montant,
      pct: depenses > 0 ? Math.round((montant / depenses) * 100) : 0,
    }));

  const dayTotals = new Map<string, number>();
  for (const t of inRange) {
    const effect = profitEffect(t);
    if (effect === 0 && !SALE_TYPES.includes(t.type)) continue;
    const key = startOfDay(at(t)).toISOString();
    dayTotals.set(key, (dayTotals.get(key) ?? 0) + effect);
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
    const p = summarize(transactions.filter((t) => at(t) >= s && at(t) < e));
    const depense = p.charges + p.achatsStock;
    return { periode: PERIOD_FR[b.period], plafond: b.amount, depense, pct: budgetProgress(depense, b.amount) };
  });

  return {
    jours,
    joursActifs: dayTotals.size,
    ventes: s30.ventes,
    depenses,
    benefice: s30.benefice,
    margePct: s30.ventes > 0 ? Math.round((s30.benefice / s30.ventes) * 100) : null,
    semaineVentes: thisWeek.ventes,
    semaineDepenses: thisWeek.charges + thisWeek.achatsStock,
    semaineBenefice: thisWeek.benefice,
    semainePrecedenteBenefice: prevWeek.benefice,
    achatsStock: s30.achatsStock,
    retraitsPerso: s30.retraitsPerso,
    epargne: s30.epargne,
    onMeDoit,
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

  if (s.onMeDoit > 0) {
    conseils.push({ titre: `On te doit ${f(s.onMeDoit)}`, detail: "Ouvre ton carnet de crédit et envoie un rappel WhatsApp aux clients les plus en retard. Évite de faire un nouveau crédit à ceux qui n'ont pas encore payé.", type: "alerte" });
  }
  if (s.ventes > 0 && s.retraitsPerso > s.benefice && s.benefice > 0) {
    conseils.push({ titre: "Tu prends plus que tu gagnes", detail: `En 30 jours, tu as pris ${f(s.retraitsPerso)} pour la maison pour ${f(s.benefice)} de bénéfice. Le reste vient de ton fonds de commerce : fixe-toi un montant maximum par jour.`, type: "alerte" });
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
