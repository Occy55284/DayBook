import { realDays } from "./finance";
import { weekSummaries } from "./weekday-stats";
import type { CapitalEntry, Commissions, Trades } from "./store";

// "How is my copy trader doing?" figures. All pure maths: no screen code.

const round2 = (n: number) => Math.round(n * 100) / 100;

export type Drawdown = {
  amount: number;            // the biggest fall from a high point to a later low (0 if there has been none)
  from: string | null;       // the day the high point was set (null = the very start, before any day)
  to: string | null;         // the day of the low point (null when amount is 0)
  peak: number;              // the running profit at that high point
  currentAmount: number;     // how far below the latest high you are today (0 = at a new high)
  currentPeakDay: string | null; // the day the latest high was set (null = the start)
};

// Drawdown on your REAL results (after the Sunday commission), day by day, oldest first.
// The running total starts at 0, so losing money from day one counts as a drawdown.
export function maxDrawdown(trades: Trades, commissions: Commissions): Drawdown {
  const real = realDays(trades, commissions);
  const keys = Object.keys(real).sort();

  let running = 0;
  let peak = 0;
  let peakDay: string | null = null;
  let best: Drawdown = { amount: 0, from: null, to: null, peak: 0, currentAmount: 0, currentPeakDay: null };

  for (const key of keys) {
    running += real[key];
    if (running > peak) { peak = running; peakDay = key; }
    const fall = peak - running;
    if (fall > best.amount) best = { ...best, amount: fall, from: peakDay, to: key, peak };
  }
  return {
    ...best,
    amount: round2(best.amount),
    peak: round2(best.peak),
    currentAmount: round2(peak - running),
    currentPeakDay: peakDay,
  };
}

// The drawdown as a % of the account at the high point: (money put in + the profit at that peak).
// null when there is no money put in to measure against.
export function drawdownPct(dd: Drawdown, moneyIn: number): number | null {
  const base = moneyIn + dd.peak;
  return moneyIn > 0 && base > 0 ? (dd.amount / base) * 100 : null;
}

export type RiskStats = {
  days: number;
  wins: number;
  losses: number;
  avgWin: number | null;      // average profitable day
  avgLoss: number | null;     // average losing day, as a positive number
  profitFactor: number | null; // total won / total lost (null when there are no losing days)
  bestRun: number;            // longest run of profitable days in a row
  worstRun: number;           // longest run of losing days in a row
};

// A flat day (exactly 0) is neither a win nor a loss, and it ends a run.
export function riskStats(trades: Trades): RiskStats {
  const keys = Object.keys(trades).sort();
  let won = 0, lost = 0, wins = 0, losses = 0, bestRun = 0, worstRun = 0, winRun = 0, lossRun = 0;
  for (const key of keys) {
    const v = trades[key];
    if (v > 0) { wins++; won += v; winRun++; lossRun = 0; }
    else if (v < 0) { losses++; lost += -v; lossRun++; winRun = 0; }
    else { winRun = 0; lossRun = 0; }
    bestRun = Math.max(bestRun, winRun);
    worstRun = Math.max(worstRun, lossRun);
  }
  return {
    days: keys.length,
    wins,
    losses,
    avgWin: wins ? round2(won / wins) : null,
    avgLoss: losses ? round2(lost / losses) : null,
    profitFactor: lost > 0 ? Math.round((won / lost) * 100) / 100 : null,
    bestRun,
    worstRun,
  };
}

export type Consistency = {
  weeks: number;
  profitableWeeks: number;
  months: number;
  profitableMonths: number;
};

// How often a week / a month ended in profit, after commission. A week or month at exactly 0 is not a profit.
export function consistency(trades: Trades, commissions: Commissions): Consistency {
  const weeks = weekSummaries(trades, commissions);
  const monthly: Record<string, number> = {};
  const real = realDays(trades, commissions);
  for (const key of Object.keys(real)) {
    const month = key.slice(0, 7);
    monthly[month] = (monthly[month] ?? 0) + real[key];
  }
  // Only count months that actually had a trading day.
  const tradedMonths = new Set(Object.keys(trades).map((k) => k.slice(0, 7)));
  const monthTotals = Object.keys(monthly).filter((m) => tradedMonths.has(m)).map((m) => round2(monthly[m]));
  return {
    weeks: weeks.length,
    profitableWeeks: weeks.filter((w) => w.net > 0).length,
    months: monthTotals.length,
    profitableMonths: monthTotals.filter((n) => n > 0).length,
  };
}

export type CommissionDrag = {
  gross: number;        // everything the trades made, before commission
  commission: number;   // everything the broker took
  kept: number;         // what you really kept
  pctTaken: number | null; // commission as a % of gross profit (null unless gross is above 0)
};

export function commissionDrag(trades: Trades, commissions: Commissions): CommissionDrag {
  const gross = Object.values(trades).reduce((s, v) => s + v, 0);
  const commission = Object.values(commissions).reduce((s, v) => s + v, 0);
  return {
    gross: round2(gross),
    commission: round2(commission),
    kept: round2(gross - commission),
    pctTaken: gross > 0 ? (commission / gross) * 100 : null,
  };
}

export type MonthReturn = {
  month: string;      // "2026-11"
  profit: number;     // what the month made after the Sunday commission
  base: number;       // the account at the start of the month, plus money added during it
  pct: number | null; // profit / base as a % (null when no money in has been entered, or the base is 0 or less)
};

// Return on capital, month by month, oldest first. Only months that have a logged trading day are listed.
//   base = what was in the account on the 1st of the month (money in, minus withdrawals, plus all earlier profit)
//          + money added during the month (starting balance, own money, bonus).
// Withdrawals during a month do not shrink that month's base, so taking profit out does not flatter the %.
export function monthlyReturns(trades: Trades, commissions: Commissions, capital: CapitalEntry[]): MonthReturn[] {
  const real = realDays(trades, commissions);
  const profitBy: Record<string, number> = {};
  for (const key of Object.keys(real)) {
    const month = key.slice(0, 7);
    profitBy[month] = (profitBy[month] ?? 0) + real[key];
  }
  const hasMoneyIn = capital.some((c) => c.kind !== "withdrawal");
  const months = [...new Set(Object.keys(trades).map((k) => k.slice(0, 7)))].sort();

  return months.map((month) => {
    const first = `${month}-01`;
    let balance = 0; // the account on the 1st
    let added = 0;   // money put in during the month
    for (const key of Object.keys(real)) if (key < first) balance += real[key];
    for (const c of capital) {
      if (c.date < first) balance += c.kind === "withdrawal" ? -c.amount : c.amount;
      else if (c.date.startsWith(month) && c.kind !== "withdrawal") added += c.amount;
    }
    const base = balance + added;
    const profit = round2(profitBy[month] ?? 0);
    return {
      month,
      profit,
      base: round2(base),
      pct: hasMoneyIn && base > 0 ? (profit / base) * 100 : null,
    };
  });
}

// The best month, the worst month and the average month, by return. Months with no % are left out.
// `worst` is null when there is only one month to compare.
export function returnHighlights(months: MonthReturn[]): {
  best: MonthReturn | null; worst: MonthReturn | null; average: number | null;
} {
  const counted = months.filter((m) => m.pct !== null);
  if (counted.length === 0) return { best: null, worst: null, average: null };
  const best = counted.reduce((a, b) => (b.pct! > a.pct! ? b : a));
  const worst = counted.reduce((a, b) => (b.pct! < a.pct! ? b : a));
  const average = counted.reduce((s, m) => s + m.pct!, 0) / counted.length;
  return { best, worst: counted.length > 1 ? worst : null, average };
}
