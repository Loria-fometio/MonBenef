/**
 * Conseils budget : statistiques envoyées à l'IA + conseils de secours sans IA.
 * Les schémas de validation (zod) utilisés par la route serveur sont dans advice-schema.ts.
 */
import type { Budget, Period, Transaction } from "@/types";
import { SALE_TYPES, profitEffect, summarize } from "@/lib/ops";
import { t } from "@/i18n";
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
      categorie: (id === "__stock" ? "Achats de stock" : id === "__perte" ? "Pertes et invendus" : id.startsWith("autre:") ? id.slice(6) : categoryLabel(id) ?? "Autre").slice(0, 40),
      montant,
      pct: depenses > 0 ? Math.round((montant / depenses) * 100) : 0,
    }))
    .slice(0, 10);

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
  const day = (j: string) => t(j).toLowerCase();

  if (s.joursActifs === 0) {
    return {
      resume: t("Tu n'as encore rien enregistré ces 30 derniers jours."),
      conseils: [
        { titre: t("Note chaque vente"), detail: t("Après chaque client, appuie sur « + » et tape le montant. En une semaine, tu verras ton vrai bénéfice."), type: "ventes" },
        { titre: t("Note aussi tes achats"), detail: t("Plantains, huile, charbon, transport : chaque dépense compte. Sans elles, le bénéfice affiché est trop beau."), type: "economie" },
        { titre: t("Fixe un budget"), detail: t("Dans l'onglet Budget, mets un plafond de dépenses pour la semaine. L'appli te prévient à 80 %."), type: "budget" },
      ],
    };
  }

  for (const b of s.budgets) {
    const periode = t(b.periode);
    if (b.pct >= 100)
      conseils.push({
        titre: t("Budget du {periode} dépassé", { periode }),
        detail: t("Tu as dépensé {depense} pour un plafond de {plafond}. Évite les achats non urgents jusqu'à la fin du {periode}.", { depense: f(b.depense), plafond: f(b.plafond), periode }),
        type: "alerte",
      });
    else if (b.pct >= 80)
      conseils.push({
        titre: t("Budget du {periode} presque atteint", { periode }),
        detail: t("Il te reste {reste} ({pct} % utilisé). Achète seulement ce qui sert à vendre.", { reste: f(b.plafond - b.depense), pct: b.pct }),
        type: "budget",
      });
  }

  if (s.benefice < 0) {
    conseils.push({ titre: t("Tu dépenses plus que tu vends"), detail: t("Sur 30 jours : ventes {ventes}, dépenses {depenses}. Vérifie tes prix ou réduis tes achats.", { ventes: f(s.ventes), depenses: f(s.depenses) }), type: "alerte" });
  } else if (s.margePct !== null && s.margePct < 25) {
    conseils.push({ titre: t("Ta marge est faible"), detail: t("Tu gardes {pct} % de ce que tu vends. Une petite hausse de prix (25 ou 50 FCFA par portion) peut beaucoup changer ton bénéfice.", { pct: s.margePct }), type: "ventes" });
  } else if (s.margePct !== null) {
    conseils.push({ titre: t("Bonne marge, continue"), detail: t("Tu gardes {pct} % de ce que tu vends, soit {benefice} de bénéfice en 30 jours. Pense à mettre une partie de côté.", { pct: s.margePct, benefice: f(s.benefice) }), type: "bravo" });
  }

  if (s.onMeDoit > 0) {
    conseils.push({ titre: t("On te doit {montant}", { montant: f(s.onMeDoit) }), detail: t("Ouvre ton carnet de crédit et envoie un rappel WhatsApp aux clients les plus en retard. Évite de faire un nouveau crédit à ceux qui n'ont pas encore payé."), type: "alerte" });
  }
  if (s.ventes > 0 && s.retraitsPerso > s.benefice && s.benefice > 0) {
    conseils.push({ titre: t("Tu prends plus que tu gagnes"), detail: t("En 30 jours, tu as pris {retraits} pour la maison pour {benefice} de bénéfice. Le reste vient de ton fonds de commerce : fixe-toi un montant maximum par jour.", { retraits: f(s.retraitsPerso), benefice: f(s.benefice) }), type: "alerte" });
  }

  const top = s.depensesParCategorie[0];
  if (top && top.pct >= 50) {
    conseils.push({ titre: t("{categorie} : {pct} % des dépenses", { categorie: t(top.categorie), pct: top.pct }), detail: t("C'est ton plus gros poste ({montant} en 30 jours). Acheter en plus grande quantité ou comparer les vendeurs peut faire baisser ce coût.", { montant: f(top.montant) }), type: "economie" });
  }

  if (s.beneficeParJourSemaine.length >= 3) {
    const sorted = [...s.beneficeParJourSemaine].sort((a, b) => b.beneficeMoyen - a.beneficeMoyen);
    const best = sorted[0];
    const worst = sorted[sorted.length - 1];
    conseils.push({
      titre: t("Le {jour} est ton meilleur jour", { jour: day(best.jour) }),
      detail: t("En moyenne {best} de bénéfice, contre {worst} le {jourWorst}. Prépare plus de marchandise le {jour}.", { best: f(best.beneficeMoyen), worst: f(worst.beneficeMoyen), jourWorst: day(worst.jour), jour: day(best.jour) }),
      type: "ventes",
    });
  }

  if (s.budgets.length === 0) {
    const suggestion = Math.round((s.depenses / s.jours) * 7 / 500) * 500;
    if (suggestion > 0)
      conseils.push({ titre: t("Fixe un budget de la semaine"), detail: t("Tu dépenses environ {montant} par semaine. Mets ce montant comme plafond dans l'onglet Budget pour être prévenue avant de dépasser.", { montant: f(suggestion) }), type: "budget" });
  }

  const evolution = s.semaineBenefice - s.semainePrecedenteBenefice;
  const resume =
    s.benefice >= 0
      ? t("En 30 jours, tu as gagné {benefice} de bénéfice.", { benefice: f(s.benefice) }) + " " + t(evolution >= 0 ? "Cette semaine va mieux que la précédente." : "Cette semaine est un peu moins bonne que la précédente.")
      : t("En 30 jours, tu as perdu {montant}. Regardons où part l'argent.", { montant: f(-s.benefice) });

  return { resume, conseils: conseils.slice(0, 4) };
}
