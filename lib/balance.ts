import { addDays, fromKey, isTradingDay, toKey } from "./dates";
import { holidayOn } from "./holidays";
import { suggestedCommission, weekNetBeforeSunday } from "./finance";
import type { CapitalEntry, Commissions, Trades } from "./store";

// Working out a day's profit or loss from the broker's closing balance.
//
//   profit or loss = closing balance - balance at the end of the day before
//                    - money you put in that day + money you took out that day
//
// "The balance at the end of the day before" is the account value Daybook already knows:
// capital in (start, deposits, bonus) - withdrawals + trades - commission, for every date BEFORE that day.
// Dates are "YYYY-MM-DD" text, so comparing them as text compares them as dates.

export const round2 = (n: number) => Math.round(n * 100) / 100;

// Money in (start, deposit, bonus) minus money out (withdrawal) for the entries that pass `keep`.
function capitalNet(entries: CapitalEntry[], keep: (date: string) => boolean): number {
  return entries.reduce(
    (s, e) => (keep(e.date) ? s + (e.kind === "withdrawal" ? -e.amount : e.amount) : s),
    0
  );
}

// What the account held at the end of the day before `key`.
export function balanceBefore(
  capital: CapitalEntry[], trades: Trades, commissions: Commissions, key: string
): number {
  const sumBefore = (m: Record<string, number>) =>
    Object.entries(m).reduce((s, [k, v]) => (k < key ? s + v : s), 0);
  return round2(capitalNet(capital, (d) => d < key) + sumBefore(trades) - sumBefore(commissions));
}

// Net money put in (or taken out) on `key` itself. It changes the balance but is not profit.
export const capitalOn = (capital: CapitalEntry[], key: string): number =>
  round2(capitalNet(capital, (d) => d === key));

// The day's profit or loss that explains going from yesterday's balance to `closing`.
export function pnlFromBalance(
  capital: CapitalEntry[], trades: Trades, commissions: Commissions, key: string, closing: number
): number {
  return round2(closing - balanceBefore(capital, trades, commissions, key) - capitalOn(capital, key));
}

// The commission the broker took on a Sunday, from the balance you see after it was taken.
// (The Friday balance, less this Sunday's balance. Positive = commission paid.)
export function commissionFromBalance(
  capital: CapitalEntry[], trades: Trades, commissions: Commissions, sundayKey: string, closing: number
): number {
  return round2(balanceBefore(capital, trades, commissions, sundayKey) + capitalOn(capital, sundayKey) - closing);
}

// How many Monday-Friday days sit between your last entry and `key` with nothing entered.
// Their profit or loss is included in the figure worked out for `key`.
export function missedTradingDays(trades: Trades, key: string): number {
  const earlier = Object.keys(trades).filter((k) => k < key);
  if (earlier.length === 0) return 0;
  const last = earlier.reduce((a, b) => (b > a ? b : a));
  let missed = 0;
  for (let d = addDays(fromKey(last), 1); toKey(d) < key; d = addDays(d, 1)) {
    if (isTradingDay(d) && !holidayOn(toKey(d))) missed += 1;
  }
  return missed;
}

// Is there an entry on a later day? If so, those were worked out from the old figure for `key`.
export const hasLaterEntries = (trades: Trades, key: string): boolean =>
  Object.keys(trades).some((k) => k > key);

// Parse what was typed in a balance box. null = nothing typed; "bad" = not a number of 0 or more.
export function parseBalance(text: string): number | null | "bad" {
  const t = text.trim().replace(/,/g, "");
  if (t === "") return null;
  const n = Number(t);
  return Number.isFinite(n) && n >= 0 ? n : "bad";
}

// What the entry box says about a typed closing balance for a trading day.
export type DayPreview =
  | { kind: "empty" }
  | { kind: "bad" }
  // No balance in Daybook yet: this figure becomes your starting balance, with no profit or loss for the day.
  | { kind: "start"; balance: number }
  | { kind: "pnl"; pnl: number; previous: number; missedDays: number; laterEntries: boolean };

export function dayPreview(
  capital: CapitalEntry[], trades: Trades, commissions: Commissions, key: string, text: string
): DayPreview {
  const closing = parseBalance(text);
  if (closing === null) return { kind: "empty" };
  if (closing === "bad") return { kind: "bad" };
  if (capital.length === 0) return { kind: "start", balance: round2(closing) };
  return {
    kind: "pnl",
    pnl: pnlFromBalance(capital, trades, commissions, key, closing),
    previous: balanceBefore(capital, trades, commissions, key),
    missedDays: missedTradingDays(trades, key),
    laterEntries: hasLaterEntries(trades, key),
  };
}

// What the commission box says about a typed balance after the Sunday commission.
export type CommissionPreview =
  | { kind: "empty" }
  | { kind: "bad" }
  | { kind: "needs-start" }                                  // no balance in Daybook to compare with yet
  | { kind: "too-high"; gain: number }                       // balance went UP: that cannot be commission
  | { kind: "ok"; commission: number; weekProfit: number; suggested: number };

export function commissionPreview(
  capital: CapitalEntry[], trades: Trades, commissions: Commissions, sundayKey: string, text: string, pct: number
): CommissionPreview {
  const closing = parseBalance(text);
  if (closing === null) return { kind: "empty" };
  if (closing === "bad") return { kind: "bad" };
  if (capital.length === 0) return { kind: "needs-start" };
  const commission = commissionFromBalance(capital, trades, commissions, sundayKey, closing);
  if (commission < 0) return { kind: "too-high", gain: -commission };
  const suggested = suggestedCommission(trades, sundayKey, pct);
  return { kind: "ok", commission, weekProfit: round2(weekNetBeforeSunday(trades, sundayKey)), suggested };
}
