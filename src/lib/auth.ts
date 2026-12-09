import { isEmail, normalizeCameroonPhone } from "@/lib/utils";
import { UserError } from "@/lib/store-types";

/** Domaine technique : un numéro est stocké dans Supabase Auth comme "237XXXXXXXXX@tel.monbenef.app" */
export const PHONE_EMAIL_DOMAIN = "tel.monbenef.app";

export interface ParsedIdentifier {
  email: string; // email utilisé par Supabase Auth
  phone: string | null; // numéro normalisé si connexion par téléphone
  realEmail: string | null;
}

export function parseIdentifier(raw: string): ParsedIdentifier {
  const value = raw.trim();
  if (isEmail(value)) {
    const email = value.toLowerCase();
    return { email, phone: null, realEmail: email };
  }
  const phone = normalizeCameroonPhone(value);
  if (!phone) {
    throw new UserError("Entre un numéro camerounais valide (ex : 6 90 12 34 56) ou un email.");
  }
  return { email: `${phone}@${PHONE_EMAIL_DOMAIN}`, phone, realEmail: null };
}

export function validatePassword(password: string) {
  if (password.length < 6) throw new UserError("Le mot de passe doit avoir au moins 6 caractères.");
}

/** Traduit les erreurs Supabase Auth en messages simples en français */
export function translateAuthError(message: string): string {
  const m = message.toLowerCase();
  if (m.includes("invalid login credentials")) return "Numéro/email ou mot de passe incorrect.";
  if (m.includes("already registered") || m.includes("already been registered"))
    return "Un compte existe déjà avec ce numéro ou cet email. Connecte-toi.";
  if (m.includes("email not confirmed")) return "Confirme ton email avant de te connecter.";
  if (m.includes("rate limit")) return "Trop de tentatives. Réessaie dans quelques minutes.";
  if (m.includes("fetch") || m.includes("network")) return "Pas de connexion internet. Vérifie ton réseau et réessaie.";
  return "Une erreur est survenue. Réessaie.";
}
