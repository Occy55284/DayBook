import { fromKey, weekStart, toKey } from "./dates";
import type { Commissions, Trades } from "./store";

// Statistics that answer: "Which weekday do I trade best on?" and "Which was my best week?"

const round2 = (n: number) => Math.round(n * 100) / 100;

export const WEEKDAY_NAMES = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday"];

export type WeekdayStat = {
  name: string;             // "Monday"
  short: string;            // "Mon"
  days: number;             // how many Mondays you have logged
  total: number;            // all those Mondays added together
  average: number;          // total / days (0 when days is 0)
  wins: number;             // days that made a profit
  winRate: number;          // wins / days, from 0 to 1 (0 when days is 0)
  best: number | null;      // your best single Monday
  worst: number | null;     // your worst single Monday
};

// One row per trading day, Monday to Friday, using your trading results.
// (Commission is paid once a week, on the Sunday, so it is not part of any single day.)
export function weekdayStats(trades: Trades): WeekdayStat[] {
  const buckets: number[][] = WEEKDAY_NAMES.map(() => []);
  for (const [key, value] of Object.entries(trades)) {
    const dow = fromKey(key).getDay(); // 0 = Sunday ... 6 = Saturday
    if (dow >= 1 && dow <= 5) buckets[dow - 1].push(value);
  }
  return buckets.map((values, i) => {
    const days = values.length;
    const total = values.reduce((s, v) => s + v, 0);
    const wins = values.filter((v) => v > 0).length;
    return {
      name: WEEKDAY_NAMES[i],
      short: WEEKDAY_NAMES[i].slice(0, 3),
      days,
      total: round2(total),
      average: days ? round2(total / days) : 0,
      wins,
      winRate: days ? wins / days : 0,
      best: days ? Math.max(...values) : null,
      worst: days ? Math.min(...values) : null,
    };
  });
}

// The best and worst weekday, judged by AVERAGE profit per day (so a weekday you have simply
// logged more often does not win just for having more days). Weekdays with no days are ignored.
// `worst` is null when there is only one weekday to compare.
export function bestAndWorstWeekday(stats: WeekdayStat[]): { best: WeekdayStat | null; worst: WeekdayStat | null } {
  const logged = stats.filter((s) => s.days > 0);
  if (logged.length === 0) return { best: null, worst: null };
  const best = logged.reduce((a, b) => (b.average > a.average ? b : a));
  const worst = logged.reduce((a, b) => (b.average < a.average ? b : a));
  return { best, worst: logged.length > 1 ? worst : null };
}

export type WeekSummary = {
  start: string;       // the Monday of the week, "YYYY-MM-DD"
  days: number;        // trading days logged that week
  trades: number;      // trading profit/loss for the week
  commission: number;  // commission paid on the Sunday after it
  net: number;         // trades minus commission: what you really kept
};

// One summary per Monday-to-Friday week that has at least one logged day, oldest first.
// The Sunday commission counts towards the week it belongs to (the week that just ended).
export function weekSummaries(trades: Trades, commissions: Commissions): WeekSummary[] {
  const weeks = new Map<string, WeekSummary>();
  const get = (key: string): WeekSummary => {
    const start = toKey(weekStart(fromKey(key)));
    let w = weeks.get(start);
    if (!w) { w = { start, days: 0, trades: 0, commission: 0, net: 0 }; weeks.set(start, w); }
    return w;
  };
  for (const [key, value] of Object.entries(trades)) {
    const w = get(key);
    w.days += 1;
    w.trades += value;
  }
  for (const [key, value] of Object.entries(commissions)) {
    get(key).commission += value;
  }
  return [...weeks.values()]
    .filter((w) => w.days > 0)
    .map((w) => ({
      ...w,
      trades: round2(w.trades),
      commission: round2(w.commission),
      net: round2(w.trades - w.commission),
    }))
    .sort((a, b) => a.start.localeCompare(b.start));
}

// Your best and worst week by what you kept after commission.
// `worst` is null when there is only one week.
export function bestAndWorstWeek(weeks: WeekSummary[]): { best: WeekSummary | null; worst: WeekSummary | null } {
  if (weeks.length === 0) return { best: null, worst: null };
  const best = weeks.reduce((a, b) => (b.net > a.net ? b : a));
  const worst = weeks.reduce((a, b) => (b.net < a.net ? b : a));
  return { best, worst: weeks.length > 1 ? worst : null };
}
