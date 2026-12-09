// Shims de next/link et next/navigation pour l'aperçu en un seul fichier (routage par #ancre).
"use client";
import { useEffect, useState } from "react";

function parse(): { path: string; params: URLSearchParams } {
  const h = (typeof location !== "undefined" ? location.hash : "").replace(/^#/, "");
  if (h === "add-depense") return { path: "/add", params: new URLSearchParams("type=depense") };
  if (h === "add-vente") return { path: "/add", params: new URLSearchParams("type=vente") };
  return { path: "/" + (h || ""), params: new URLSearchParams() };
}

export function toHash(href: string): string {
  const [path, query] = href.split("?");
  const name = path.replace(/^\/|\/$/g, "");
  if (name === "add" && query) {
    const t = new URLSearchParams(query).get("type");
    if (t) return `#add-${t}`;
  }
  return name ? `#${name}` : "#";
}

const listeners = new Set<() => void>();
function navigate(href: string, replace = false) {
  const hash = toHash(href);
  if (replace) history.replaceState(null, "", hash);
  else history.pushState(null, "", hash);
  listeners.forEach((l) => l());
}
if (typeof window !== "undefined") {
  window.addEventListener("hashchange", () => listeners.forEach((l) => l()));
  window.addEventListener("popstate", () => listeners.forEach((l) => l()));
}

export function useRoute() {
  const [route, setRoute] = useState(parse);
  useEffect(() => {
    const l = () => {
      setRoute(parse());
      window.scrollTo(0, 0);
    };
    listeners.add(l);
    return () => void listeners.delete(l);
  }, []);
  return route;
}

export function useRouter() {
  return {
    push: (h: string) => navigate(h),
    replace: (h: string) => navigate(h, true),
    back: () => history.back(),
  };
}
export function usePathname() {
  return useRoute().path;
}
export function useSearchParams() {
  return useRoute().params;
}

export default function Link({ href, children, ...rest }: { href: string; children: React.ReactNode } & React.AnchorHTMLAttributes<HTMLAnchorElement>) {
  return (
    <a
      href={toHash(href)}
      {...rest}
      onClick={(e) => {
        e.preventDefault();
        navigate(href);
      }}
    >
      {children}
    </a>
  );
}
