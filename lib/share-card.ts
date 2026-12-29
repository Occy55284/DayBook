import { entriesInPeriod, runningTotal } from "./analytics";
import { formatWeekRange, monthGrid, monthName, toKey, weekDays, weekStart } from "./dates";
import { realDays } from "./finance";
import { HeatLevel, heatLevel, maxAbsOf } from "./heat";
import { holidayOn } from "./holidays";
import type { Commissions, Trades } from "./store";

// Everything the shareable "month card" (or "week card") shows, worked out from the logged days.
// No drawing happens here, so it can be tested without a screen.
export type ShareCell = { day: number; value: number | null; level: HeatLevel | null; holiday?: ReturnType<typeof holidayOn> };

export type ShareCardModel = {
  kind: "month" | "week";
  label: string;                    // "December 2026" or "Dec 7 – 11, 2026"
  net: number;                      // the period's profit, minus any commission logged for it
  commissionTaken: boolean;         // true once a commission has been logged in this period (until then, net is before commission)
  tradedDays: number;               // days with a result logged (Mon-Fri)
  winDays: number;
  lossDays: number;
  winRate: number | null;           // % of traded days that were wins; null when no days
  best: { day: number; value: number } | null;
  rows: (ShareCell | null)[][];     // calendar rows, Monday to Friday (one row for a week); null = not in this month
  curve: number[];                  // running total after each logged day (for the little chart)
};

export function buildShareCard(trades: Trades, commissions: Commissions, year: number, month: number): ShareCardModel {
  const anchor = new Date(year, month, 1);
  return build("month", `${monthName(month)} ${year}`, anchor, monthGrid(year, month), trades, commissions);
}

// The same card for one trading week (Monday to Friday, plus that week's Sunday commission in the net).
export function buildWeekShareCard(trades: Trades, commissions: Commissions, anchor: Date): ShareCardModel {
  const monday = weekStart(anchor);
  return build("week", formatWeekRange(monday), anchor, [weekDays(monday)], trades, commissions);
}

function build(
  kind: "month" | "week", label: string, anchor: Date, grid: (Date | null)[][], trades: Trades, commissions: Commissions
): ShareCardModel {
  const days = entriesInPeriod(trades, kind, anchor);
  const values = days.map((d) => d.value);
  const maxAbs = maxAbsOf(values);

  const rows = grid.map((week) =>
    week.map((d): ShareCell | null => {
      if (!d) return null;
      const key = toKey(d);
      const v = trades[key];
      return v === undefined
        ? { day: d.getDate(), value: null, level: null, holiday: holidayOn(key) }
        : { day: d.getDate(), value: v, level: heatLevel(v, maxAbs) };
    })
  );

  const winDays = values.filter((v) => v > 0).length;
  const lossDays = values.filter((v) => v < 0).length;
  const bestEntry = days.length ? days.reduce((a, b) => (b.value > a.value ? b : a)) : null;
  const combined = entriesInPeriod(realDays(trades, commissions), kind, anchor);

  return {
    kind,
    label,
    net: combined.reduce((sum, e) => sum + e.value, 0),
    commissionTaken: entriesInPeriod(commissions, kind, anchor).some((e) => e.value !== 0),
    tradedDays: days.length,
    winDays,
    lossDays,
    winRate: days.length ? (winDays / days.length) * 100 : null,
    best: bestEntry ? { day: Number(bestEntry.key.slice(8, 10)), value: bestEntry.value } : null,
    rows,
    curve: runningTotal(combined).map((p) => p.value),
  };
}
