"use client";

import { Fragment, useEffect, useState } from "react";
import { getLang, LANG_EVENT, type Lang } from "@/i18n";

/** Ré-affiche toute l'appli quand la langue change (les textes sont lus au rendu). */
export function LangProvider({ children }: { children: React.ReactNode }) {
  const [lang, setL] = useState<Lang>("fr");
  useEffect(() => {
    const sync = () => {
      const l = getLang();
      document.documentElement.lang = l;
      setL(l);
    };
    sync();
    window.addEventListener(LANG_EVENT, sync);
    return () => window.removeEventListener(LANG_EVENT, sync);
  }, []);
  return <Fragment key={lang}>{children}</Fragment>;
}
