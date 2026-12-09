/**
 * POST /api/advice : conseils budget personnalisés générés par Claude.
 * - La clé ANTHROPIC_API_KEY reste côté serveur (jamais envoyée au navigateur).
 * - Seuls des montants agrégés sont envoyés à l'IA (aucun nom, numéro ni description).
 * - L'appel exige une session Supabase valide (jeton envoyé par l'appli).
 */
import Anthropic from "@anthropic-ai/sdk";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import { createClient } from "@supabase/supabase-js";
import { NextResponse } from "next/server";
import { AdviceSchema, StatsSchema } from "@/lib/advice-schema";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MODEL = process.env.CLAUDE_MODEL || "claude-opus-5-5";

const SYSTEM = `Tu es le conseiller de MonBenef, une appli pour les petits commerçants du Cameroun (vendeuses de plantains frits, beignets, braises, petits restaurants, revendeurs).
Tu reçois les chiffres des 30 derniers jours d'un commerce, en FCFA.
Donne des conseils pour mieux gérer le budget et protéger le bénéfice.

Règles :
- Écris en français simple, comme une grande sœur qui s'y connaît. Tutoie. Pas de jargon comptable.
- Chaque conseil s'appuie sur un chiffre précis des données et propose une action concrète, faisable dès demain.
- Montants arrondis, écrits avec un espace pour les milliers et « FCFA » (ex : 12 500 FCFA).
- Si un budget est dépassé ou au-dessus de 80 %, commence par ça.
- Si les données sont trop peu nombreuses, dis-le et encourage à tout noter.
- Ne parle pas de crédit, d'emprunt, d'investissements financiers ni de banque.`;

export async function POST(req: Request) {
  if (!process.env.ANTHROPIC_API_KEY) {
    return NextResponse.json({ error: "ai_not_configured" }, { status: 503 });
  }

  // Vérifie que la demande vient d'une utilisatrice connectée
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  const token = req.headers.get("authorization")?.replace(/^Bearer\s+/i, "");
  if (!url || !anon || !token) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const { data: auth } = await createClient(url, anon).auth.getUser(token);
  if (!auth.user) return NextResponse.json({ error: "unauthorized" }, { status: 401 });

  const parsed = StatsSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "bad_request" }, { status: 400 });

  const client = new Anthropic();
  try {
    const response = await client.beta.messages.parse({
      model: MODEL,
      max_tokens: 4000,
      betas: ["server-side-fallback-2026-07-01"],
      fallbacks: "default",
      output_config: { effort: "low", format: betaZodOutputFormat(AdviceSchema) },
      system: SYSTEM,
      messages: [
        {
          role: "user",
          content: `Voici les chiffres de mon commerce (JSON) :\n${JSON.stringify(parsed.data)}\n\nDonne-moi un résumé et 3 ou 4 conseils.`,
        },
      ],
    });
    if (response.stop_reason === "refusal" || !response.parsed_output) {
      return NextResponse.json({ error: "no_advice" }, { status: 502 });
    }
    return NextResponse.json({ advice: response.parsed_output, model: response.model });
  } catch (error) {
    if (error instanceof Anthropic.RateLimitError) return NextResponse.json({ error: "rate_limited" }, { status: 429 });
    if (error instanceof Anthropic.AuthenticationError) {
      console.error("Clé ANTHROPIC_API_KEY invalide");
      return NextResponse.json({ error: "ai_not_configured" }, { status: 503 });
    }
    if (error instanceof Anthropic.APIError) {
      console.error(`Erreur API Claude ${error.status}:`, error.message);
      return NextResponse.json({ error: "ai_error" }, { status: 502 });
    }
    console.error(error);
    return NextResponse.json({ error: "ai_error" }, { status: 502 });
  }
}
