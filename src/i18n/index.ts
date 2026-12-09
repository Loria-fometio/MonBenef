// Multilingue très léger : la phrase française sert de clé, la traduction anglaise est dans en.ts.
// Une phrase sans traduction s'affiche en français (jamais d'écran vide).
import { en } from "./en";

export type Lang = "fr" | "en";
export const LANGS: { id: Lang; label: string; short: string }[] = [
  { id: "fr", label: "Français", short: "FR" },
  { id: "en", label: "English", short: "EN" },
];

const KEY = "monbenef-lang";
export const LANG_EVENT = "monbenef-lang";
let current: Lang = "fr";
let initialized = false;

function detect(): Lang {
  try {
    const saved = localStorage.getItem(KEY);
    if (saved === "fr" || saved === "en") return saved;
    return navigator.language?.toLowerCase().startsWith("en") ? "en" : "fr";
  } catch {
    return "fr";
  }
}

export function getLang(): Lang {
  if (!initialized && typeof window !== "undefined") {
    current = detect();
    initialized = true;
  }
  return current;
}

export function setLang(lang: Lang) {
  current = lang;
  initialized = true;
  try {
    localStorage.setItem(KEY, lang);
  } catch {
    /* ignore */
  }
  if (typeof document !== "undefined") document.documentElement.lang = lang;
  if (typeof window !== "undefined") window.dispatchEvent(new CustomEvent(LANG_EVENT));
}

/** Locale pour les dates et nombres */
export const locale = () => (getLang() === "en" ? "en-GB" : "fr-FR");

/** Traduit une phrase française. Variables : t("Vente de {montant}", { montant: "2 500 FCFA" }) */
export function t(fr: string, vars?: Record<string, string | number>): string {
  let s = getLang() === "en" ? en[fr] ?? fr : fr;
  if (vars) for (const [k, v] of Object.entries(vars)) s = s.split(`{${k}}`).join(String(v));
  return s;
}

/** Pluriel simple : plural(n, "{n} opération", "{n} opérations") */
export function plural(n: number, one: string, many: string): string {
  return t(n > 1 ? many : one, { n });
}

/** Dictionnaire de libellés défini au chargement du module : traduit à chaque lecture */
export function i18nRecord<T extends Record<string, string>>(r: T): T {
  return new Proxy(r, { get: (o, k) => (typeof k === "string" && typeof o[k] === "string" ? t(o[k] as string) : Reflect.get(o, k)) });
}

/** Rend traduisibles certains champs texte d'un objet (ex : label, help) */
export function i18nFields<T extends object>(o: T, keys: (keyof T)[]): T {
  for (const k of keys) {
    const fr = o[k];
    if (typeof fr === "string") Object.defineProperty(o, k, { get: () => t(fr), enumerable: true, configurable: true });
  }
  return o;
}
