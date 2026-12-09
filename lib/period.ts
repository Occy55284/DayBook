import { addDays, commissionSunday, toKey, weekDays, weekStart } from "./dates";
import type { Commissions, Trades } from "./store";

// Helpers for the Total P&L card on the Calendar: the period before this one, and the running total inside it.

export type PeriodMode = "week" | "month" | "year" | "all";

const pad = (n: number) => String(n).padStart(2, "0");
const monthPrefix = (y: number, m: number) => `${y}-${pad(m + 1)}`;

// Net result (trades minus commission) for the period, and how many entries it holds.
// A week includes the Sunday after it, because that is when its commission is paid.
export function periodNet(
  trades: Trades, commissions: Commissions, mode: PeriodMode, anchor: Date
): { net: number; entries: number } {
  let inPeriod: (key: string) => boolean;
  if (mode === "week") {
    const monday = weekStart(anchor);
    const keys = new Set([...weekDays(monday).map(toKey), toKey(commissionSunday(monday))]);
    inPeriod = (k) => keys.has(k);
  } else if (mode === "month") {
    const p = monthPrefix(anchor.getFullYear(), anchor.getMonth());
    inPeriod = (k) => k.startsWith(p);
  } else if (mode === "year") {
    const p = `${anchor.getFullYear()}-`;
    inPeriod = (k) => k.startsWith(p);
  } else {
    inPeriod = () => true;
  }
  let net = 0;
  let entries = 0;
  for (const [k, v] of Object.entries(trades)) if (inPeriod(k)) { net += v; entries += 1; }
  for (const [k, v] of Object.entries(commissions)) if (inPeriod(k)) { net -= v; entries += 1; }
  return { net, entries };
}

// A date inside the period before the one shown. "All time" has no earlier period.
export function previousAnchor(mode: PeriodMode, anchor: Date): Date | null {
  if (mode === "week") return addDays(anchor, -7);
  if (mode === "month") return new Date(anchor.getFullYear(), anchor.getMonth() - 1, 1);
  if (mode === "year") return new Date(anchor.getFullYear() - 1, 0, 1);
  return null;
}

export const PREVIOUS_LABEL: Record<PeriodMode, string> = {
  week: "last week", month: "last month", year: "last year", all: "",
};

// The running total (after commission) as it builds up through the period, starting from 0.
// Week: one point per day Mon-Sun. Month: one per day. Year: one per month.
// It stops at the last day (or month) that has an entry, so the line does not run flat into the future.
// null when there is nothing to draw.
export function runningSeries(
  trades: Trades, commissions: Commissions, mode: PeriodMode, anchor: Date
): number[] | null {
  if (mode === "all") return null;
  const slots: string[][] = []; // each slot is the date keys (or key prefix) that add to the running total
  if (mode === "week") {
    const monday = weekStart(anchor);
    for (const d of [...weekDays(monday), commissionSunday(monday)]) slots.push([toKey(d)]);
  } else if (mode === "month") {
    const y = anchor.getFullYear();
    const m = anchor.getMonth();
    const days = new Date(y, m + 1, 0).getDate();
    for (let d = 1; d <= days; d++) slots.push([toKey(new Date(y, m, d))]);
  } else {
    for (let m = 0; m < 12; m++) slots.push([monthPrefix(anchor.getFullYear(), m)]);
  }
  const amount = (slot: string[]) => {
    const match = (k: string) => slot.some((s) => (mode === "year" ? k.startsWith(s) : k === s));
    let sum = 0;
    let has = false;
    for (const [k, v] of Object.entries(trades)) if (match(k)) { sum += v; has = true; }
    for (const [k, v] of Object.entries(commissions)) if (match(k)) { sum -= v; has = true; }
    return { sum, has };
  };
  const per = slots.map(amount);
  let last = -1;
  per.forEach((p, i) => { if (p.has) last = i; });
  if (last < 0) return null;
  const points = [0];
  let running = 0;
  for (let i = 0; i <= last; i++) { running += per[i].sum; points.push(Math.round(running * 100) / 100); }
  return points;
}
