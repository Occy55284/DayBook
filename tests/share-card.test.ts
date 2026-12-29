import { describe, expect, it } from "vitest";
import { buildShareCard, buildWeekShareCard } from "@/lib/share-card";

// December 2026 starts on a Tuesday. Mon 7 Dec ... Fri 11 Dec is the second week; Sun 13 Dec is a commission day.
const trades = { "2026-12-01": 100, "2026-12-02": -40, "2026-12-03": 60, "2026-12-07": 20 };
const commissions = { "2026-12-06": 18 };

describe("buildShareCard", () => {
  const card = buildShareCard(trades, commissions, 2026, 11);

  it("labels the month", () => expect(card.label).toBe("December 2026"));
  it("net is after commission", () => expect(card.net).toBe(100 - 40 + 60 + 20 - 18));
  it("knows a commission was taken", () => expect(card.commissionTaken).toBe(true));
  it("knows when no commission has been logged yet", () =>
    expect(buildShareCard(trades, {}, 2026, 11).commissionTaken).toBe(false));
  it("counts wins, losses and win rate", () => {
    expect(card.tradedDays).toBe(4);
    expect(card.winDays).toBe(3);
    expect(card.lossDays).toBe(1);
    expect(card.winRate).toBe(75);
  });
  it("finds the best day", () => expect(card.best).toEqual({ day: 1, value: 100 }));
  it("lays days out Monday to Friday, blank before the 1st", () => {
    expect(card.rows[0].map((c) => c?.day ?? null)).toEqual([null, 1, 2, 3, 4]);
    expect(card.rows[0][1]).toMatchObject({ value: 100, level: 4 });
    expect(card.rows[0][2]).toMatchObject({ value: -40 });
    expect(card.rows[0][4]).toMatchObject({ day: 4, value: null, level: null }); // nothing logged on the 4th
  });
  it("marks Christmas Day when nothing is entered", () =>
    expect(card.rows[3][4]).toMatchObject({ day: 25, holiday: { short: "XMAS" } }));
  it("curve ends at the net", () => expect(card.curve[card.curve.length - 1]).toBe(card.net));
});

describe("buildShareCard with nothing logged", () => {
  it("is empty but safe", () => {
    const c = buildShareCard({}, {}, 2026, 11);
    expect(c).toMatchObject({ net: 0, tradedDays: 0, winRate: null, best: null, curve: [] });
  });
});

describe("buildWeekShareCard", () => {
  // Week of Mon 7 Dec 2026. Any day in the week gives the same card.
  const card = buildWeekShareCard(trades, commissions, new Date(2026, 11, 9));

  it("is one Monday-Friday row", () => {
    expect(card.kind).toBe("week");
    expect(card.label).toBe("7 – 11 Dec 2026");
    expect(card.rows).toHaveLength(1);
    expect(card.rows[0].map((c) => c?.day)).toEqual([7, 8, 9, 10, 11]);
    expect(card.rows[0][0]).toMatchObject({ value: 20, level: 4 });
    expect(card.rows[0][1]).toMatchObject({ value: null, level: null });
  });
  it("marks Christmas Day in its week", () =>
    expect(buildWeekShareCard({}, {}, new Date(2026, 11, 21)).rows[0][4]).toMatchObject({ day: 25, holiday: { short: "XMAS" } }));
  it("counts only that week", () => {
    expect(card.tradedDays).toBe(1);
    expect(card.winDays).toBe(1);
    expect(card.winRate).toBe(100);
    expect(card.best).toEqual({ day: 7, value: 20 });
  });
  it("includes the week's Sunday commission in the net", () => {
    const withSunday = buildWeekShareCard({ "2026-12-07": 100 }, { "2026-12-13": 30 }, new Date(2026, 11, 7));
    expect(withSunday.net).toBe(70);
  });
  it("says commission is taken only once the Sunday commission is logged", () => {
    const week = (c: Record<string, number>) => buildWeekShareCard({ "2026-12-07": 100 }, c, new Date(2026, 11, 7));
    expect(week({}).commissionTaken).toBe(false);
    expect(week({ "2026-12-13": 30 }).commissionTaken).toBe(true);
    expect(week({ "2026-12-20": 30 }).commissionTaken).toBe(false); // the next week's commission is not this week's
  });
});
