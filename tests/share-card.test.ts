import { describe, expect, it } from "vitest";
import { buildShareCard } from "@/lib/share-card";

// December 2026 starts on a Tuesday. Mon 7 Dec ... Fri 11 Dec is the second week; Sun 13 Dec is a commission day.
const trades = { "2026-12-01": 100, "2026-12-02": -40, "2026-12-03": 60, "2026-12-07": 20 };
const commissions = { "2026-12-06": 18 };

describe("buildShareCard", () => {
  const card = buildShareCard(trades, commissions, 2026, 11);

  it("labels the month", () => expect(card.monthLabel).toBe("December 2026"));
  it("net is after commission", () => expect(card.net).toBe(100 - 40 + 60 + 20 - 18));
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
  it("curve ends at the net", () => expect(card.curve[card.curve.length - 1]).toBe(card.net));
});

describe("buildShareCard with nothing logged", () => {
  it("is empty but safe", () => {
    const c = buildShareCard({}, {}, 2026, 11);
    expect(c).toMatchObject({ net: 0, tradedDays: 0, winRate: null, best: null, curve: [] });
  });
});
