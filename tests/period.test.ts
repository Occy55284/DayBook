import { describe, expect, it } from "vitest";
import { periodNet, previousAnchor, runningSeries } from "@/lib/period";

// 7 Dec 2026 is a Monday.
const trades = { "2026-12-07": 16, "2026-12-08": -6, "2026-12-09": 80, "2026-11-30": 10, "2026-11-25": 100 };
const commissions = { "2026-12-13": 10, "2026-11-29": 5 };
const wed = new Date(2026, 11, 9);

describe("periodNet", () => {
  it("adds up a week, including its Sunday commission", () => {
    expect(periodNet(trades, commissions, "week", wed)).toEqual({ net: 80, entries: 4 });
  });
  it("adds up a month", () => {
    expect(periodNet(trades, commissions, "month", wed)).toEqual({ net: 80, entries: 4 });
    expect(periodNet(trades, commissions, "month", new Date(2026, 10, 15))).toEqual({ net: 105, entries: 3 });
  });
  it("adds up a year and all time", () => {
    expect(periodNet(trades, commissions, "year", wed).net).toBe(185);
    expect(periodNet(trades, commissions, "all", wed).entries).toBe(7);
  });
  it("reports no entries for an empty period", () => {
    expect(periodNet(trades, commissions, "year", new Date(2025, 5, 1))).toEqual({ net: 0, entries: 0 });
  });
});

describe("previousAnchor", () => {
  it("steps back one week, month or year", () => {
    expect(previousAnchor("week", wed)).toEqual(new Date(2026, 11, 2));
    expect(previousAnchor("month", wed)).toEqual(new Date(2026, 10, 1));
    expect(previousAnchor("year", wed)).toEqual(new Date(2025, 0, 1));
  });
  it("has none for all time", () => {
    expect(previousAnchor("all", wed)).toBeNull();
  });
});

describe("runningSeries", () => {
  it("builds up day by day through the week, from 0, and stops at the last entry", () => {
    expect(runningSeries(trades, {}, "week", wed)).toEqual([0, 16, 10, 90]);
  });
  it("takes the Sunday commission off at the end of the week", () => {
    expect(runningSeries(trades, commissions, "week", wed)).toEqual([0, 16, 10, 90, 90, 90, 80]);
  });
  it("builds a month one day at a time", () => {
    const s = runningSeries(trades, commissions, "month", wed)!;
    expect(s[0]).toBe(0);
    expect(s).toHaveLength(14); // start + days 1..13
    expect(s[s.length - 1]).toBe(80);
  });
  it("builds a year one month at a time", () => {
    expect(runningSeries(trades, commissions, "year", wed)).toEqual([
      0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 105, 185,
    ]);
  });
  it("is null for all time and for a period with no entries", () => {
    expect(runningSeries(trades, commissions, "all", wed)).toBeNull();
    expect(runningSeries(trades, commissions, "week", new Date(2026, 0, 6))).toBeNull();
  });
});
