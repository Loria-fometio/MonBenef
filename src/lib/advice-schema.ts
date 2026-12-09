/** Schémas zod de la route /api/advice (côté serveur uniquement). */
import { z } from "zod";
import type { Advice, Stats } from "@/lib/advice";

export const StatsSchema = z.object({
  jours: z.number().int().min(1).max(60),
  joursActifs: z.number().int().min(0),
  ventes: z.number().min(0),
  depenses: z.number().min(0),
  benefice: z.number(),
  margePct: z.number().nullable(),
  semaineVentes: z.number().min(0),
  semaineDepenses: z.number().min(0),
  semainePrecedenteBenefice: z.number(),
  semaineBenefice: z.number(),
  achatsStock: z.number().min(0),
  retraitsPerso: z.number().min(0),
  epargne: z.number().min(0),
  onMeDoit: z.number(),
  depensesParCategorie: z.array(z.object({ categorie: z.string().max(40), montant: z.number().min(0), pct: z.number() })).max(20),
  beneficeParJourSemaine: z.array(z.object({ jour: z.string().max(12), beneficeMoyen: z.number() })).max(7),
  budgets: z
    .array(z.object({ periode: z.enum(["jour", "semaine", "mois"]), plafond: z.number().min(0), depense: z.number().min(0), pct: z.number() }))
    .max(3),
});

export const AdviceSchema = z.object({
  resume: z.string().describe("Une ou deux phrases simples qui disent comment va le commerce"),
  conseils: z
    .array(
      z.object({
        titre: z.string().describe("Titre court, 6 mots maximum"),
        detail: z.string().describe("Conseil concret en 2 ou 3 phrases simples, avec les chiffres en FCFA"),
        type: z.enum(["economie", "budget", "ventes", "alerte", "bravo"]),
      }),
    )
    .describe("Entre 3 et 4 conseils, le plus important d'abord"),
});

// Garde les schémas alignés sur les types partagés
type Same<A, B> = [A] extends [B] ? ([B] extends [A] ? true : never) : never;
const _statsOk: Same<z.infer<typeof StatsSchema>, Stats> = true;
const _adviceOk: Same<z.infer<typeof AdviceSchema>, Advice> = true;
void _statsOk;
void _adviceOk;
