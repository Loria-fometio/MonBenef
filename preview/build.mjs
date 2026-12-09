// Construit un aperçu autonome (un seul fichier HTML, mode démo) : node preview/build.mjs
import { build } from "esbuild";
import { readFileSync, readdirSync, writeFileSync, mkdirSync } from "node:fs";
import { execSync } from "node:child_process";
import path from "node:path";

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
const shim = path.join(root, "preview/shims/router.tsx");

const result = await build({
  entryPoints: [path.join(root, "preview/entry.tsx")],
  bundle: true,
  minify: true,
  write: false,
  format: "iife",
  jsx: "automatic",
  target: "es2019",
  define: {
    "process.env.NODE_ENV": '"production"',
    "process.env.NEXT_PUBLIC_SUPABASE_URL": '""',
    "process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY": '""',
    "process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY": '""',
    "process.env.NEXT_PUBLIC_PREVIEW": '"1"',
  },
  alias: { "next/link": shim, "next/navigation": shim, "@": path.join(root, "src") },
  tsconfig: path.join(root, "tsconfig.json"),
});
const js = result.outputFiles[0].text.replace(/<\/script/gi, "<\\/script");

// CSS Tailwind compilé par le build Next (lancer `npm run build` avant)
const cssDir = path.join(root, ".next/static/css");
const css = readdirSync(cssDir).filter((f) => f.endsWith(".css")).map((f) => readFileSync(path.join(cssDir, f), "utf8")).join("\n");

const html = `<!DOCTYPE html>
<html lang="fr"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>MonBenef</title>
<meta name="claude:search" content="Aperçu de MonBenef, une appli mobile de gestion financière pour petits commerçants. On y enregistre ses ventes et dépenses en FCFA, on voit son bénéfice du jour, de la semaine ou du mois, un graphique et un budget avec alerte. Interface verte, en français, style appli de téléphone.">
<link rel="preconnect" href="https://fonts.googleapis.com"><link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&display=swap" rel="stylesheet">
<style>:root{color-scheme:light;--font-inter:"Inter"}${css}</style>
</head><body><div id="root"></div><script>${js}</script></body></html>`;
mkdirSync(path.join(root, "preview/dist"), { recursive: true });
writeFileSync(path.join(root, "preview/dist/index.html"), html);
console.log("preview/dist/index.html", (html.length / 1024).toFixed(0) + " KB");
