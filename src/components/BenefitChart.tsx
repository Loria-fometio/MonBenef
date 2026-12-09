"use client";


import { t } from "@/i18n";
import { useMemo, useState } from "react";
import type { DailyPoint } from "@/lib/store";
import { cn, formatDayLabel, formatFCFA, formatShortDate } from "@/lib/utils";

const HEIGHT = 160;
const PAD_TOP = 22;
const PAD_BOTTOM = 22;

/** Graphique en barres du bénéfice par jour (vert = gain, rouge = perte). SVG sans dépendance. */
export function BenefitChart({ data }: { data: DailyPoint[] }) {
  const [selected, setSelected] = useState<number | null>(null);
  const n = data.length;
  const short = n <= 7;

  const { max, min, bestIndex } = useMemo(() => {
    let max = 0;
    let min = 0;
    let bestIndex = -1;
    data.forEach((d, i) => {
      if (d.benefice > max) {
        max = d.benefice;
        bestIndex = i;
      }
      if (d.benefice < min) min = d.benefice;
    });
    return { max, min, bestIndex };
  }, [data]);

  const range = max - min || 1;
  const plotH = HEIGHT - PAD_TOP - PAD_BOTTOM;
  const y = (v: number) => PAD_TOP + ((max - v) / range) * plotH;
  const zeroY = y(0);
  const width = 100; // unités viewBox en % ; on dessine en coordonnées relatives
  const slot = width / Math.max(n, 1);
  const barW = Math.min(slot * (short ? 0.5 : 0.62), 9);

  const active = selected ?? (bestIndex >= 0 ? bestIndex : null);
  const activePoint = active !== null ? data[active] : null;
  const hasData = data.some((d) => d.ventes > 0 || d.depenses > 0);

  return (
    <div>
      <div className="mb-2 min-h-[44px]" aria-live="polite">
        {activePoint && hasData ? (
          <>
            <p className="text-sm text-ink-muted first-letter:uppercase">
              {formatDayLabel(activePoint.date, true)}
              {selected === null && bestIndex >= 0 && t(" · meilleur jour")}
            </p>
            <p className={cn("amount text-lg", activePoint.benefice < 0 ? "text-danger" : "text-ink")}>
              {formatFCFA(activePoint.benefice)}
              <span className="ml-2 text-sm font-normal text-ink-muted">
                {t("ventes")} {formatFCFA(activePoint.ventes, false)} {t("· dépenses")} {formatFCFA(activePoint.depenses, false)}
              </span>
            </p>
          </>
        ) : (
          <p className="text-sm text-ink-muted">{t("Pas encore de données. Enregistre ta première vente !")}</p>
        )}
      </div>

      <svg
        viewBox={`0 0 ${width} ${HEIGHT}`}
        preserveAspectRatio="none"
        className="h-40 w-full touch-manipulation"
        role="img"
        aria-label={t("Bénéfice par jour sur {n} jours", { n })}
        onMouseLeave={() => setSelected(null)}
      >
        <line x1={0} x2={width} y1={zeroY} y2={zeroY} stroke="#E5E7EB" strokeWidth={0.4} vectorEffect="non-scaling-stroke" />
        {data.map((d, i) => {
          const cx = slot * i + slot / 2;
          const top = Math.min(y(d.benefice), zeroY);
          const h = Math.max(Math.abs(y(d.benefice) - zeroY), d.benefice === 0 ? 0 : 1.5);
          const isActive = active === i;
          const positive = d.benefice >= 0;
          return (
            <g key={i}>
              {/* zone de clic plus large que la barre */}
              <rect
                x={slot * i}
                y={0}
                width={slot}
                height={HEIGHT}
                fill={isActive && selected !== null ? "#F3F4F6" : "transparent"}
                onMouseEnter={() => setSelected(i)}
                onClick={() => setSelected(i)}
                style={{ cursor: "pointer" }}
              />
              {h > 0 && (
                <rect
                  x={cx - barW / 2}
                  y={top}
                  width={barW}
                  height={h}
                  rx={Math.min(barW / 2, 2)}
                  fill={positive ? (isActive ? "#059669" : "#10B981") : "#EF4444"}
                  pointerEvents="none"
                />
              )}
            </g>
          );
        })}
      </svg>
      <div className="mt-1 grid text-center text-[12px] text-ink-faint" style={{ gridTemplateColumns: `repeat(${n}, minmax(0, 1fr))` }}>
        {data.map((d, i) => (
          <span key={i} className={cn("truncate capitalize", active === i && "font-semibold text-ink")}>
            {short ? formatDayLabel(d.date).replace(".", "") : i % 5 === 0 || i === n - 1 ? formatShortDate(d.date) : ""}
          </span>
        ))}
      </div>
    </div>
  );
}
