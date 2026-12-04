import { describe, expect, it } from "vitest";
import {
  bestAndWorstWeek, bestAndWorstWeekday, weekSummaries, weekdayStats,
} from "../lib/weekday-stats";

// Real calendar: 2026-11-09 is a Monday.
const trades = {
  "2026-11-09": 40,   // Mon
  "2026-11-10": -10,  // Tue
  "2026-11-11": 20,   // Wed
  "2026-11-16": 60,   // Mon (next week)
  "2026-11-17": -30,  // Tue
  "2026-11-18": 0,    // Wed (flat day)
};

describe("weekdayStats", () => {
  const stats = weekdayStats(trades);

  it("always returns Monday to Friday, in order", () => {
    expect(stats.map((s) => s.short)).toEqual(["Mon", "Tue", "Wed", "Thu", "Fri"]);
  });

  it("adds up each weekday: days, total, average", () => {
    const mon = stats[0];
    expect(mon.days).toBe(2);
    expect(mon.total).toBe(100);
    expect(mon.average).toBe(50);
    const tue = stats[1];
    expect(tue.total).toBe(-40);
    expect(tue.average).toBe(-20);
  });

  it("win rate counts only profitable days (a flat day is not a win)", () => {
    expect(stats[0].winRate).toBe(1);     // 2 of 2
    expect(stats[1].winRate).toBe(0);     // 0 of 2
    expect(stats[2].wins).toBe(1);        // 20 wins, 0 does not
    expect(stats[2].winRate).toBe(0.5);
  });

  it("tracks best and worst single day", () => {
    expect(stats[0].best).toBe(60);
    expect(stats[0].worst).toBe(40);
    expect(stats[1].best).toBe(-10);
    expect(stats[1].worst).toBe(-30);
  });

  it("a weekday with no days is all zeros and null", () => {
    expect(stats[3]).toMatchObject({ days: 0, total: 0, average: 0, winRate: 0, best: null, worst: null });
  });

  it("ignores weekend dates and handles no data", () => {
    expect(weekdayStats({ "2026-11-14": 99 }).every((s) => s.days === 0)).toBe(true); // a Saturday
    expect(weekdayStats({}).every((s) => s.days === 0)).toBe(true);
  });

  it("rounds to pence", () => {
    const s = weekdayStats({ "2026-11-09": 0.1, "2026-11-16": 0.2 })[0];
    expect(s.total).toBe(0.3);
  });
});

describe("bestAndWorstWeekday", () => {
  it("judges by average, not by total", () => {
    // Monday: two days averaging 10 (total 20). Tuesday: one day of 15 (total 15, higher average).
    const stats = weekdayStats({ "2026-11-09": 10, "2026-11-16": 10, "2026-11-10": 15 });
    const { best } = bestAndWorstWeekday(stats);
    expect(best?.name).toBe("Tuesday");
  });

  it("picks best and worst from the example data", () => {
    const { best, worst } = bestAndWorstWeekday(weekdayStats(trades));
    expect(best?.name).toBe("Monday");
    expect(worst?.name).toBe("Tuesday");
  });

  it("only one weekday logged: a best, but no worst", () => {
    const { best, worst } = bestAndWorstWeekday(weekdayStats({ "2026-11-09": 5 }));
    expect(best?.name).toBe("Monday");
    expect(worst).toBeNull();
  });

  it("no data: neither", () => {
    expect(bestAndWorstWeekday(weekdayStats({}))).toEqual({ best: null, worst: null });
  });
});

describe("weekSummaries", () => {
  const commissions = { "2026-11-15": 15 }; // the Sunday after the week of 9 Nov

  it("groups days into Monday-to-Friday weeks and subtracts that week's Sunday commission", () => {
    const weeks = weekSummaries(trades, commissions);
    expect(weeks).toEqual([
      { start: "2026-11-09", days: 3, trades: 50, commission: 15, net: 35 },
      { start: "2026-11-16", days: 3, trades: 30, commission: 0, net: 30 },
    ]);
  });

  it("is oldest first and empty with no data", () => {
    expect(weekSummaries(trades, {}).map((w) => w.start)).toEqual(["2026-11-09", "2026-11-16"]);
    expect(weekSummaries({}, {})).toEqual([]);
  });

  it("ignores a commission with no trading days in its week", () => {
    expect(weekSummaries({}, { "2026-11-15": 10 })).toEqual([]);
  });
});

describe("bestAndWorstWeek", () => {
  it("ranks by what you kept after commission", () => {
    // Raw trades: week 1 = 50, week 2 = 30. But week 1 paid 25 commission, so week 2 is better.
    const weeks = weekSummaries(trades, { "2026-11-15": 25 });
    const { best, worst } = bestAndWorstWeek(weeks);
    expect(best?.start).toBe("2026-11-16");
    expect(worst?.start).toBe("2026-11-09");
  });

  it("one week: a best, but no worst. No weeks: neither", () => {
    expect(bestAndWorstWeek(weekSummaries({ "2026-11-09": 5 }, {})).worst).toBeNull();
    expect(bestAndWorstWeek([])).toEqual({ best: null, worst: null });
  });
});
