import type { Trades } from "./store";

// Small helpers for the Week list: the summary line above the days and the win-streak badge.

export type WeekSummary = {
  wins: number;
  losses: number;
  best: { key: string; value: number } | null;   // biggest winning day (null if no day was a win)
  worst: { key: string; value: number } | null;  // biggest losing day (null if no day was a loss)
};

// `keys` are the date keys ("YYYY-MM-DD") of the days in the week. Days with nothing entered are skipped.
// A day of exactly 0 is neither a win nor a loss.
export function weekSummary(trades: Trades, keys: string[]): WeekSummary {
  const s: WeekSummary = { wins: 0, losses: 0, best: null, worst: null };
  for (const key of keys) {
    const value = trades[key];
    if (value === undefined) continue;
    if (value > 0) {
      s.wins += 1;
      if (!s.best || value > s.best.value) s.best = { key, value };
    } else if (value < 0) {
      s.losses += 1;
      if (!s.worst || value < s.worst.value) s.worst = { key, value };
    }
  }
  return s;
}

// How many winning days in a row end on `key` (that day included). 0 if `key` was not a win.
// Only days with an entry count, so a weekend or a day with nothing entered does not break a streak.
export function winStreakAt(trades: Trades, key: string): number {
  if (!((trades[key] ?? 0) > 0)) return 0;
  const earlier = Object.keys(trades).filter((k) => k < key).sort().reverse();
  let streak = 1;
  for (const k of earlier) {
    if (trades[k] > 0) streak += 1;
    else break;
  }
  return streak;
}

// A streak is only worth a badge from this many wins in a row.
export const STREAK_MIN = 3;

// The commission as a % of the week's profit, or null when there is no profit to compare with.
export function commissionShare(commission: number, weekProfit: number): number | null {
  return weekProfit > 0 ? (commission / weekProfit) * 100 : null;
}

// A short "vibe" label for a week or month, picked from how it went. Used by the Calendar's week card and the share card.
//   win = a good one, loss = a rough one, cool = mixed (some losses, but not a loss overall).
export type Vibe = { text: string; tone: "win" | "loss" | "cool" };

export function periodVibe(kind: "week" | "month", wins: number, losses: number, net: number): Vibe | null {
  const traded = wins + losses;
  if (traded === 0) return null;
  const word = kind === "week" ? "WEEK" : "MONTH";
  const winRate = (wins / traded) * 100;
  if (losses === 0) return { text: `PERFECT ${word}`, tone: "win" };
  if (net >= 0 && winRate >= 60) return { text: `SOLID ${word}`, tone: "win" };
  if (net >= 0) return { text: "IN THE GREEN", tone: "win" };
  if (wins === 0) return { text: `TOUGH ${word}`, tone: "loss" };
  return { text: "COOL-DOWN", tone: "cool" };
}
