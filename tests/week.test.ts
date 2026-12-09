import { describe, expect, it } from "vitest";
import { commissionShare, weekSummary, winStreakAt } from "@/lib/week";

describe("weekSummary", () => {
  const keys = ["2026-12-07", "2026-12-08", "2026-12-09", "2026-12-10", "2026-12-11"];

  it("counts wins and losses and finds the best and worst day", () => {
    const s = weekSummary({ "2026-12-07": 16, "2026-12-08": -30, "2026-12-09": 79, "2026-12-10": -5 }, keys);
    expect(s.wins).toBe(2);
    expect(s.losses).toBe(2);
    expect(s.best).toEqual({ key: "2026-12-09", value: 79 });
    expect(s.worst).toEqual({ key: "2026-12-08", value: -30 });
  });

  it("has no best or worst when there are no wins or losses", () => {
    const s = weekSummary({ "2026-12-07": 0 }, keys);
    expect(s).toEqual({ wins: 0, losses: 0, best: null, worst: null });
    expect(weekSummary({}, keys).wins).toBe(0);
  });

  it("ignores days outside the week", () => {
    expect(weekSummary({ "2026-12-14": 50 }, keys).wins).toBe(0);
  });
});

describe("winStreakAt", () => {
  const trades = { "2026-12-01": -5, "2026-12-02": 10, "2026-12-03": 20, "2026-12-04": 30, "2026-12-07": 5 };

  it("counts consecutive wins ending on the day, across a weekend", () => {
    expect(winStreakAt(trades, "2026-12-02")).toBe(1);
    expect(winStreakAt(trades, "2026-12-04")).toBe(3);
    expect(winStreakAt(trades, "2026-12-07")).toBe(4);
  });

  it("is 0 for a loss, a zero day or a day with no entry", () => {
    expect(winStreakAt(trades, "2026-12-01")).toBe(0);
    expect(winStreakAt({ "2026-12-01": 0 }, "2026-12-01")).toBe(0);
    expect(winStreakAt(trades, "2026-12-05")).toBe(0);
  });

  it("is broken by a loss", () => {
    expect(winStreakAt({ ...trades, "2026-12-03": -1 }, "2026-12-04")).toBe(1);
  });
});

describe("commissionShare", () => {
  it("is the commission as a % of the week's profit", () => {
    expect(commissionShare(45, 300)).toBe(15);
  });
  it("is null when the week had no profit", () => {
    expect(commissionShare(45, 0)).toBeNull();
    expect(commissionShare(45, -20)).toBeNull();
  });
});
