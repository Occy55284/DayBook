import { describe, expect, it } from "vitest";
import { commissionDrag, consistency, drawdownPct, maxDrawdown, riskStats } from "../lib/copy-report";

// 2026-11-09 is a Monday. This is the worked example from the explanation:
// +50, +30, -40, -25, +60  =>  running 50, 80 (peak), 40, 15 (low), 75
const example = {
  "2026-11-09": 50,
  "2026-11-10": 30,
  "2026-11-11": -40,
  "2026-11-12": -25,
  "2026-11-13": 60,
};

describe("maxDrawdown", () => {
  it("finds the biggest fall from a peak: the 65 example", () => {
    const dd = maxDrawdown(example, {});
    expect(dd.amount).toBe(65);
    expect(dd.from).toBe("2026-11-10"); // the peak of 80
    expect(dd.to).toBe("2026-11-12");    // the low of 15
    expect(dd.peak).toBe(80);
  });

  it("current drawdown: where you are now compared with the latest high", () => {
    const dd = maxDrawdown(example, {});
    expect(dd.currentAmount).toBe(5);              // 75 now, peak 80
    expect(dd.currentPeakDay).toBe("2026-11-10");
  });

  it("is 0 at a new high", () => {
    const dd = maxDrawdown({ "2026-11-09": 10, "2026-11-10": 5 }, {});
    expect(dd.amount).toBe(0);
    expect(dd.currentAmount).toBe(0);
    expect(dd.to).toBeNull();
  });

  it("a loss from day one is a drawdown from the start", () => {
    const dd = maxDrawdown({ "2026-11-09": -20, "2026-11-10": -5, "2026-11-11": 10 }, {});
    expect(dd.amount).toBe(25);
    expect(dd.from).toBeNull(); // the high point was the start, before any day
    expect(dd.to).toBe("2026-11-10");
  });

  it("uses results AFTER the Sunday commission", () => {
    // Mon +100, then a commission of 30 on the Sunday: the running total falls from 100 to 70.
    const dd = maxDrawdown({ "2026-11-09": 100 }, { "2026-11-15": 30 });
    expect(dd.amount).toBe(30);
    expect(dd.to).toBe("2026-11-15");
  });

  it("no data: all zero", () => {
    expect(maxDrawdown({}, {})).toEqual({
      amount: 0, from: null, to: null, peak: 0, currentAmount: 0, currentPeakDay: null,
    });
  });
});

describe("drawdownPct", () => {
  it("is the fall as a % of money put in plus the profit at the peak", () => {
    const dd = maxDrawdown(example, {});
    // base = 500 + 80 = 580; 65 / 580 = 11.2%
    expect(drawdownPct(dd, 500)).toBeCloseTo(11.2069, 3);
  });
  it("null when no money in is known", () => {
    expect(drawdownPct(maxDrawdown(example, {}), 0)).toBeNull();
  });
});

describe("riskStats", () => {
  it("average win, average loss, profit factor", () => {
    const r = riskStats(example);
    expect(r.days).toBe(5);
    expect(r.wins).toBe(3);
    expect(r.losses).toBe(2);
    expect(r.avgWin).toBe(46.67);  // (50+30+60)/3
    expect(r.avgLoss).toBe(32.5);  // (40+25)/2
    expect(r.profitFactor).toBe(2.15); // 140 / 65
  });

  it("longest runs of wins and losses in a row", () => {
    const r = riskStats(example);
    expect(r.bestRun).toBe(2);  // +50, +30
    expect(r.worstRun).toBe(2); // -40, -25
  });

  it("a flat day ends a run and is neither a win nor a loss", () => {
    const r = riskStats({ "2026-11-09": 5, "2026-11-10": 0, "2026-11-11": 5 });
    expect(r.wins).toBe(2);
    expect(r.losses).toBe(0);
    expect(r.bestRun).toBe(1);
  });

  it("no losing days: no profit factor and no average loss", () => {
    const r = riskStats({ "2026-11-09": 5 });
    expect(r.profitFactor).toBeNull();
    expect(r.avgLoss).toBeNull();
  });

  it("no data", () => {
    expect(riskStats({})).toMatchObject({ days: 0, avgWin: null, avgLoss: null, profitFactor: null, bestRun: 0, worstRun: 0 });
  });
});

describe("consistency", () => {
  it("counts profitable weeks and months after commission", () => {
    const trades = {
      "2026-11-09": 100,  // week 1: +100, minus 30 commission = +70 (profitable)
      "2026-11-16": -50,  // week 2: -50 (loss)
      "2026-12-01": 20,   // week of 30 Nov: +20, no commission (profitable)
    };
    const c = consistency(trades, { "2026-11-15": 30 });
    expect(c.weeks).toBe(3);
    expect(c.profitableWeeks).toBe(2);
    // November: 100 - 30 - 50 = +20 (profitable). December: +20 (profitable).
    expect(c.months).toBe(2);
    expect(c.profitableMonths).toBe(2);
  });

  it("a losing month is not counted", () => {
    const c = consistency({ "2026-11-09": 10, "2026-12-01": -5 }, {});
    expect(c.months).toBe(2);
    expect(c.profitableMonths).toBe(1);
  });

  it("no data", () => {
    expect(consistency({}, {})).toEqual({ weeks: 0, profitableWeeks: 0, months: 0, profitableMonths: 0 });
  });
});

describe("commissionDrag", () => {
  it("gross, commission, kept and the % taken", () => {
    const d = commissionDrag({ "2026-11-09": 100, "2026-11-10": 100 }, { "2026-11-15": 60 });
    expect(d).toEqual({ gross: 200, commission: 60, kept: 140, pctTaken: 30 });
  });

  it("no % when the trades have not made a profit", () => {
    expect(commissionDrag({ "2026-11-09": -10 }, {}).pctTaken).toBeNull();
    expect(commissionDrag({}, {})).toEqual({ gross: 0, commission: 0, kept: 0, pctTaken: null });
  });
});
