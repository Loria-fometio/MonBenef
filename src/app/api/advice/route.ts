/**
 * POST /api/advice : conseils budget personnalisés générés par Claude.
 * - Fournisseur choisi par AI_PROVIDER : "anthropic" (Claude, par défaut) ou "openrouter".
 * - Les clés (ANTHROPIC_API_KEY, OPENROUTER_API_KEY) restent côté serveur.
 * - Seuls des montants agrégés sont envoyés à l'IA (aucun nom, numéro ni description).
 * - L'appel exige une session Supabase valide (jeton envoyé par l'appli).
 */
import Anthropic from "@anthropic-ai/sdk";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import { createClient } from "@supabase/supabase-js";
import { NextResponse } from "next/server";
import { z } from "zod";
import type { Advice, Stats } from "@/lib/advice";
import { AdviceSchema, StatsSchema } from "@/lib/advice-schema";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const PROVIDER = process.env.AI_PROVIDER === "openrouter" ? "openrouter" : "anthropic";
const CLAUDE_MODEL = process.env.CLAUDE_MODEL || "claude-opus-5-5";
// "openrouter/free" choisit automatiquement un modèle gratuit disponible
const OPENROUTER_MODEL = process.env.OPENROUTER_MODEL || "openrouter/free";

class AdviceError extends Error {
  constructor(public code: string, public status: number) {
    super(code);
  }
}

const SYSTEM = `Tu es le conseiller de MonBenef, une appli pour les petits commerçants du Cameroun (vendeuses de plantains frits, beignets, braises, petits restaurants, revendeurs).
Tu reçois les chiffres des 30 derniers jours d'un commerce, en FCFA.
Le bénéfice = ventes (payées et à crédit) − dépenses − pertes − achats de stock. L'argent pris pour la maison (retraitsPerso),
l'épargne/tontine et les prêts ne changent pas le bénéfice mais vident la caisse. onMeDoit = ventes à crédit pas encore payées.
Donne des conseils pour mieux gérer le budget et protéger le bénéfice.

Règles :
- Écris en français simple, comme une grande sœur qui s'y connaît. Tutoie. Pas de jargon comptable.
- Chaque conseil s'appuie sur un chiffre précis des données et propose une action concrète, faisable dès demain.
- Montants arrondis, écrits avec un espace pour les milliers et « FCFA » (ex : 12 500 FCFA).
- Si un budget est dépassé ou au-dessus de 80 %, commence par ça.
- Si les données sont trop peu nombreuses, dis-le et encourage à tout noter.
- Ne parle pas de crédit, d'emprunt, d'investissements financiers ni de banque.`;

type Lang = "fr" | "en";
function userPrompt(stats: Stats, lang: Lang) {
  const langue = lang === "en" ? "\n\nIMPORTANT : écris le résumé et les conseils en anglais simple (English), même ton, en tutoyant (you)." : "";
  return `Voici les chiffres de mon commerce (JSON) :\n${JSON.stringify(stats)}\n\nDonne-moi un résumé et 3 ou 4 conseils.${langue}`;
}

/* ---------- Claude (API Anthropic) ---------- */
async function adviceFromClaude(stats: Stats, lang: Lang): Promise<Advice> {
  if (!process.env.ANTHROPIC_API_KEY) throw new AdviceError("ai_not_configured", 503);
  const client = new Anthropic();
  try {
    const response = await client.beta.messages.parse({
      model: CLAUDE_MODEL,
      max_tokens: 4000,
      betas: ["server-side-fallback-2026-07-01"],
      fallbacks: "default",
      output_config: { effort: "low", format: betaZodOutputFormat(AdviceSchema) },
      system: SYSTEM,
      messages: [{ role: "user", content: userPrompt(stats, lang) }],
    });
    if (response.stop_reason === "refusal" || !response.parsed_output) throw new AdviceError("no_advice", 502);
    return response.parsed_output;
  } catch (error) {
    if (error instanceof AdviceError) throw error;
    if (error instanceof Anthropic.RateLimitError) throw new AdviceError("rate_limited", 429);
    if (error instanceof Anthropic.AuthenticationError) {
      console.error("Clé ANTHROPIC_API_KEY invalide");
      throw new AdviceError("ai_not_configured", 503);
    }
    if (error instanceof Anthropic.APIError) console.error(`Erreur API Claude ${error.status}:`, error.message);
    else console.error(error);
    throw new AdviceError("ai_error", 502);
  }
}

/* ---------- OpenRouter (API compatible OpenAI, modèles gratuits possibles) ---------- */
const log = (...args: unknown[]) => console.error("[MonBenef IA]", ...args);

const JSON_HINT = `Réponds UNIQUEMENT avec un objet JSON, sans texte autour, de la forme :
{"resume": "…", "conseils": [{"titre": "…", "detail": "…", "type": "economie|budget|ventes|alerte|bravo"}]}`;

async function callOpenRouter(stats: Stats, structured: boolean, lang: Lang) {
  const key = process.env.OPENROUTER_API_KEY;
  if (!key) throw new AdviceError("ai_not_configured", 503);
  const res = await fetch("https://openrouter.ai/api/v1/chat/completions", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${key}`,
      "Content-Type": "application/json",
      "X-Title": "MonBenef",
    },
    body: JSON.stringify({
      model: OPENROUTER_MODEL,
      max_tokens: 4000,
      messages: [
        { role: "system", content: `${SYSTEM}\n\n${JSON_HINT}` },
        { role: "user", content: userPrompt(stats, lang) },
      ],
      ...(structured
        ? {
            response_format: { type: "json_schema", json_schema: { name: "conseils", strict: true, schema: z.toJSONSchema(AdviceSchema) } },
            provider: { require_parameters: true },
          }
        : {}),
    }),
    signal: AbortSignal.timeout(60_000),
  }).catch((e) => {
    log("OpenRouter injoignable (réseau ou délai dépassé) :", e instanceof Error ? e.message : e);
    throw new AdviceError("ai_error", 502);
  });

  const body = await res.text().catch(() => "");
  if (!res.ok) {
    log(`OpenRouter a répondu ${res.status} avec le modèle « ${OPENROUTER_MODEL} » :`, body.slice(0, 600));
    if (res.status === 401) log("=> Clé OPENROUTER_API_KEY invalide. Vérifie .env.local puis redémarre « npm run dev ».");
    if (res.status === 402) log("=> Crédits insuffisants pour ce modèle. Choisis un modèle gratuit (OPENROUTER_MODEL=openrouter/free).");
    if (res.status === 404 && /data policy|privacy/i.test(body))
      log("=> Active les modèles gratuits dans https://openrouter.ai/settings/privacy (autoriser les fournisseurs gratuits).");
    if (res.status === 429) throw new AdviceError("rate_limited", 429);
    if (res.status === 401 || res.status === 402) throw new AdviceError("ai_not_configured", 503);
    throw new AdviceError(res.status === 400 || res.status === 404 ? "unsupported" : "ai_error", 502);
  }

  let data: { model?: string; choices?: { message?: { content?: string | null } }[] } = {};
  try {
    data = JSON.parse(body);
  } catch {
    log("Réponse OpenRouter illisible :", body.slice(0, 300));
    throw new AdviceError("no_advice", 502);
  }
  const text = data.choices?.[0]?.message?.content ?? "";
  // Certains modèles gratuits entourent le JSON de texte ou de ```json : on extrait l'objet
  let parsedJson: unknown = null;
  try {
    parsedJson = JSON.parse(text.slice(text.indexOf("{"), text.lastIndexOf("}") + 1));
  } catch {
    /* traité juste en dessous */
  }
  const parsed = AdviceSchema.safeParse(parsedJson);
  if (!parsed.success) {
    log(`Réponse hors format du modèle « ${data.model ?? OPENROUTER_MODEL} » :`, text.slice(0, 400) || "(vide)");
    throw new AdviceError("no_advice", 502);
  }
  console.log(`[MonBenef IA] Conseils générés par ${data.model ?? OPENROUTER_MODEL}`);
  return parsed.data;
}

async function adviceFromOpenRouter(stats: Stats, lang: Lang): Promise<Advice> {
  try {
    return await callOpenRouter(stats, true, lang);
  } catch (e) {
    // Beaucoup de modèles gratuits ne gèrent pas le format JSON imposé : on réessaie en le demandant dans le texte
    if (e instanceof AdviceError && (e.code === "unsupported" || e.code === "no_advice")) {
      log("Nouvel essai sans format JSON imposé…");
      return callOpenRouter(stats, false, lang);
    }
    throw e;
  }
}

export async function POST(req: Request) {
  const configured = PROVIDER === "openrouter" ? !!process.env.OPENROUTER_API_KEY : !!process.env.ANTHROPIC_API_KEY;
  if (!configured) return NextResponse.json({ error: "ai_not_configured" }, { status: 503 });

  // Vérifie que la demande vient d'une utilisatrice connectée
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anon = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  const token = req.headers.get("authorization")?.replace(/^Bearer\s+/i, "");
  if (!url || !anon || !token) {
    console.error("[MonBenef IA] Refusé : Supabase non configuré côté serveur ou utilisatrice non connectée");
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }
  const { data: auth, error: authError } = await createClient(url, anon).auth.getUser(token);
  if (!auth.user) {
    console.error("[MonBenef IA] Refusé : session Supabase invalide", authError?.message ?? "");
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }

  const parsed = StatsSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    console.error("[MonBenef IA] Chiffres envoyés invalides :", JSON.stringify(parsed.error.issues).slice(0, 500));
    return NextResponse.json({ error: "bad_request" }, { status: 400 });
  }

  const lang: Lang = req.headers.get("x-lang") === "en" ? "en" : "fr";
  try {
    const advice = PROVIDER === "openrouter" ? await adviceFromOpenRouter(parsed.data, lang) : await adviceFromClaude(parsed.data, lang);
    return NextResponse.json({ advice, provider: PROVIDER });
  } catch (error) {
    if (!(error instanceof AdviceError)) console.error("[MonBenef IA] Erreur inattendue :", error);
    const e = error instanceof AdviceError ? (error.code === "unsupported" ? new AdviceError("ai_error", 502) : error) : new AdviceError("ai_error", 502);
    return NextResponse.json({ error: e.code }, { status: e.status });
  }
}
