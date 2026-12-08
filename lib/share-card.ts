import { entriesInPeriod, runningTotal } from "./analytics";
import { monthGrid, monthName, toKey } from "./dates";
import { realDays } from "./finance";
import { HeatLevel, heatLevel, maxAbsOf } from "./heat";
import type { Commissions, Trades } from "./store";

// Everything the shareable "month card" shows, worked out from the logged days.
// No drawing happens here, so it can be tested without a screen.
export type ShareCell = { day: number; value: number | null; level: HeatLevel | null };

export type ShareCardModel = {
  monthLabel: string;               // "December 2026"
  net: number;                      // the month's profit after commission
  tradedDays: number;               // days with a result logged (Mon-Fri)
  winDays: number;
  lossDays: number;
  winRate: number | null;           // % of traded days that were wins; null when no days
  best: { day: number; value: number } | null;
  rows: (ShareCell | null)[][];     // calendar rows, Monday to Friday; null = not in this month
  curve: number[];                  // running total after each logged day (for the little chart)
};

export function buildShareCard(trades: Trades, commissions: Commissions, year: number, month: number): ShareCardModel {
  const anchor = new Date(year, month, 1);
  const days = entriesInPeriod(trades, "month", anchor);
  const values = days.map((d) => d.value);
  const maxAbs = maxAbsOf(values);

  const rows = monthGrid(year, month).map((week) =>
    week.map((d): ShareCell | null => {
      if (!d) return null;
      const v = trades[toKey(d)];
      return v === undefined
        ? { day: d.getDate(), value: null, level: null }
        : { day: d.getDate(), value: v, level: heatLevel(v, maxAbs) };
    })
  );

  const winDays = values.filter((v) => v > 0).length;
  const lossDays = values.filter((v) => v < 0).length;
  const bestEntry = days.length ? days.reduce((a, b) => (b.value > a.value ? b : a)) : null;
  const combined = entriesInPeriod(realDays(trades, commissions), "month", anchor);

  return {
    monthLabel: `${monthName(month)} ${year}`,
    net: combined.reduce((s, e) => s + e.value, 0),
    tradedDays: days.length,
    winDays,
    lossDays,
    winRate: days.length ? (winDays / days.length) * 100 : null,
    best: bestEntry ? { day: Number(bestEntry.key.slice(8, 10)), value: bestEntry.value } : null,
    rows,
    curve: runningTotal(combined).map((p) => p.value),
  };
}
