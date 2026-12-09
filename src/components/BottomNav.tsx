"use client";


import { t } from "@/i18n";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Home, List, Plus, User, Wallet } from "lucide-react";
import { cn } from "@/lib/utils";

const tabs = [
  { href: "/dashboard", label: "Accueil", icon: Home },
  { href: "/history", label: "Transactions", icon: List },
  null, // emplacement du bouton +
  { href: "/budget", label: "Budget", icon: Wallet },
  { href: "/profile", label: "Profil", icon: User },
] as const;

export function BottomNav() {
  const pathname = usePathname();
  const active = (href: string) => pathname === href || pathname.startsWith(href + "/");

  return (
    <nav className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-white pb-[env(safe-area-inset-bottom)]">
      <ul className="mx-auto grid h-16 max-w-app grid-cols-5 items-center">
        {tabs.map((tab) =>
          tab === null ? (
            <li key="add" className="flex justify-center">
              <Link
                href="/add"
                aria-label={t("Nouvelle transaction")}
                className="-mt-8 flex h-14 w-14 items-center justify-center rounded-full bg-primary text-white shadow-lg ring-4 ring-app transition-colors hover:bg-primary-dark"
              >
                <Plus size={28} strokeWidth={2.5} />
              </Link>
            </li>
          ) : (
            <li key={tab.href}>
              <Link
                href={tab.href}
                className={cn(
                  "flex h-16 flex-col items-center justify-center gap-0.5 text-xs",
                  active(tab.href) ? "font-semibold text-primary" : "text-ink-faint",
                )}
                aria-current={active(tab.href) ? "page" : undefined}
              >
                <tab.icon size={24} />
                <span>{t(tab.label)}</span>
              </Link>
            </li>
          ),
        )}
      </ul>
    </nav>
  );
}
