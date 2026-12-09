"use client";


import { t } from "@/i18n";
import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { ArrowLeft, Calculator, CircleCheck, Loader2, TriangleAlert } from "lucide-react";
import type { NewTransaction, Summary, Wallet } from "@/types";
import { useToast } from "@/components/Providers";
import { errorMessage, store } from "@/lib/store";
import { WALLETS } from "@/lib/ops";
import { cn, formatDayLabel, formatFCFA, parseAmount, periodRange } from "@/lib/utils";

type Choice = "ventes" | "ecart";

/** Clôture de journée : compter chaque poche, comparer au solde attendu, enregistrer l'écart */
export default function ClosingPage() {
  const router = useRouter();
  const toast = useToast();
  const [expected, setExpected] = useState<Record<Wallet, number> | null>(null);
  const [today, setToday] = useState<Summary | null>(null);
  const [counted, setCounted] = useState<Record<Wallet, string>>({ especes: "", momo: "", om: "" });
  const [choices, setChoices] = useState<Record<Wallet, Choice>>({ especes: "ventes", momo: "ventes", om: "ventes" });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const { start, end } = periodRange("day");
      const [bal, s] = await Promise.all([store.getBalances(), store.getSummary(start, end)]);
      setExpected(bal);
      setToday(s);
    } catch (e) {
      setError(errorMessage(e));
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const diffs = WALLETS.map((w) => {
    const value = counted[w.id].trim() === "" ? null : parseAmount(counted[w.id]) ?? (counted[w.id].trim() === "0" ? 0 : null);
    return { ...w, counted: value, diff: value === null || !expected ? null : value - expected[w.id] };
  });
  const toRecord = diffs.filter((d) => d.diff !== null && d.diff !== 0);

  async function validate() {
    setSaving(true);
    setError(null);
    try {
      const lines: NewTransaction[] = toRecord.map((d) => {
        if (d.diff! > 0) {
          return choices[d.id] === "ventes"
            ? { type: "vente", amount: d.diff!, wallet: d.id, description: t("Ventes non notées (clôture du jour)") }
            : { type: "apport", amount: d.diff!, wallet: d.id, description: t("Écart de caisse en plus (clôture)") };
        }
        return { type: "depense", amount: -d.diff!, wallet: d.id, category: "ecart_caisse", description: t("Manque dans la caisse (clôture du jour)") };
      });
      if (lines.length) await store.addTransactions(lines);
      toast(lines.length ? t("Journée clôturée, caisse ajustée") : t("Journée clôturée : ta caisse tombe juste"));
      router.replace("/dashboard");
    } catch (e) {
      setError(errorMessage(e));
      setSaving(false);
    }
  }

  return (
    <div className="space-y-5">
      <header className="flex items-center gap-2">
        <Link href="/dashboard" aria-label={t("Retour")} className="-ml-2 flex h-10 w-10 items-center justify-center rounded-full hover:bg-line/60">
          <ArrowLeft size={24} />
        </Link>
        <div>
          <h1 className="text-2xl font-bold">{t("Fin de journée")}</h1>
          <p className="text-sm text-ink-muted first-letter:uppercase">{formatDayLabel(new Date(), true)}</p>
        </div>
      </header>

      {today && (
        <div className="card grid grid-cols-3 gap-2 text-center">
          <div>
            <p className="text-xs text-ink-muted">{t("Ventes")}</p>
            <p className="amount whitespace-nowrap text-sm">{formatFCFA(today.ventes, false)}</p>
          </div>
          <div>
            <p className="text-xs text-ink-muted">{t("Dépenses")}</p>
            <p className="amount whitespace-nowrap text-sm">{formatFCFA(today.charges + today.achatsStock, false)}</p>
          </div>
          <div>
            <p className="text-xs text-ink-muted">{t("Bénéfice")}</p>
            <p className={cn("amount whitespace-nowrap text-sm", today.benefice < 0 ? "text-danger" : "text-primary-dark")}>{formatFCFA(today.benefice, false)}</p>
          </div>
        </div>
      )}

      <section className="card space-y-4">
        <h2 className="flex items-center gap-2 text-xl font-semibold">
          <Calculator size={20} className="text-primary" /> {t("Combien as-tu maintenant ?")}
        </h2>
        <p className="-mt-2 text-sm text-ink-muted">{t("Compte tes billets et regarde tes soldes MoMo et Orange Money. Laisse vide une poche que tu n'utilises pas.")}</p>
        {!expected ? (
          <div className="flex justify-center py-4 text-ink-muted">
            <Loader2 className="animate-spin" />
          </div>
        ) : (
          diffs.map((d) => (
            <div key={d.id} className="space-y-2">
              <div className="flex items-center gap-3">
                <label htmlFor={`count-${d.id}`} className="flex flex-1 items-center gap-2 text-base font-medium">
                  <span className="h-3 w-3 shrink-0 rounded-full" style={{ background: d.color }} aria-hidden />
                  <span className="leading-tight">
                    {d.label}
                    <span className="block text-sm font-normal text-ink-muted">attendu {formatFCFA(d.id ? expected[d.id] : 0, false)}</span>
                  </span>
                </label>
                <input
                  id={`count-${d.id}`}
                  inputMode="numeric"
                  placeholder={t("Compté")}
                  value={counted[d.id]}
                  onChange={(e) => setCounted({ ...counted, [d.id]: e.target.value.replace(/[^\d\s]/g, "") })}
                  className="input h-12 w-36 text-right font-semibold tabular-nums"
                />
              </div>
              {d.diff === 0 && (
                <p className="flex items-center gap-1 text-sm font-semibold text-primary-dark">
                  <CircleCheck size={16} /> {t("La caisse tombe juste")}
                </p>
              )}
              {d.diff !== null && d.diff > 0 && (
                <div className="rounded-btn bg-primary-light/50 p-3 text-sm">
                  <p className="font-semibold text-primary-text">{t("Il y a")} {formatFCFA(d.diff)} {t("de plus que prévu. C'est :")}</p>
                  <div className="mt-2 flex flex-wrap gap-2">
                    {(["ventes", "ecart"] as Choice[]).map((c) => (
                      <button
                        key={c}
                        type="button"
                        onClick={() => setChoices({ ...choices, [d.id]: c })}
                        className={cn("h-9 rounded-full border px-3 font-medium", choices[d.id] === c ? "border-primary bg-white text-primary-text" : "border-line bg-white/60 text-ink-muted")}
                      >
                        {c === "ventes" ? t("Des ventes non notées") : t("De l'argent à moi")}
                      </button>
                    ))}
                  </div>
                </div>
              )}
              {d.diff !== null && d.diff < 0 && (
                <p className="flex items-start gap-1 rounded-btn bg-secondary-light/60 p-3 text-sm font-semibold text-secondary-text">
                  <TriangleAlert size={16} className="mt-0.5 shrink-0" /> {t("Il manque")} {formatFCFA(-d.diff)}{t(". Vérifie si tu as oublié une dépense ou un retrait. Sinon, il sera noté comme écart de caisse.")}
                </p>
              )}
            </div>
          ))
        )}
      </section>

      {error && <p role="alert" className="rounded-btn bg-red-50 px-4 py-3 font-semibold text-danger">{error}</p>}

      <button onClick={validate} disabled={saving || !expected || diffs.every((d) => d.counted === null)} className="btn-primary w-full">
        {saving && <Loader2 size={20} className="animate-spin" />}
        {toRecord.length ? t("Valider et ajuster ({n})", { n: toRecord.length }) : t("Valider ma journée")}
      </button>
      <p className="text-center text-sm text-ink-faint">
        {t("Astuce : si tu ne notes pas chaque vente, compte simplement ta caisse le soir. L'écart sera enregistré comme ventes du jour.")}
      </p>
    </div>
  );
}
