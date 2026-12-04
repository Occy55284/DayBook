import { describe, expect, it } from "vitest";
import type { CapitalEntry } from "../lib/store";
import {
  commissionDrag, consistency, drawdownPct, maxDrawdown, monthlyReturns, returnHighlights, riskStats,
} from "../lib/copy-report";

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

let id = 0;
const cap = (kind: CapitalEntry["kind"], amount: number, date: string): CapitalEntry =>
  ({ id: String(++id), date, kind, amount, note: "" });

describe("monthlyReturns", () => {
  it("a month's return is its profit over the account at the start of the month", () => {
    // 1000 starting balance, Nov makes 100 => 10%. Dec then starts with 1100 and makes 55 => 5%.
    const months = monthlyReturns(
      { "2026-11-09": 100, "2026-12-01": 55 },
      {},
      [cap("start", 1000, "2026-11-01")],
    );
    expect(months).toEqual([
      { month: "2026-11", profit: 100, base: 1000, pct: 10 },
      { month: "2026-12", profit: 55, base: 1100, pct: 5 },
    ]);
  });

  it("uses profit AFTER the Sunday commission", () => {
    const [nov] = monthlyReturns({ "2026-11-09": 100 }, { "2026-11-15": 30 }, [cap("start", 1000, "2026-11-01")]);
    expect(nov.profit).toBe(70);
    expect(nov.pct).toBeCloseTo(7, 10);
  });

  it("a withdrawal lowers the NEXT month's starting account", () => {
    const [, dec] = monthlyReturns(
      { "2026-11-09": 100, "2026-12-01": 90 },
      {},
      [cap("start", 1000, "2026-11-01"), cap("withdrawal", 200, "2026-11-20")],
    );
    expect(dec.base).toBe(900); // 1000 + 100 - 200
    expect(dec.pct).toBeCloseTo(10, 10);
  });

  it("money added during the month counts towards that month's base", () => {
    const [, dec] = monthlyReturns(
      { "2026-11-09": 100, "2026-12-01": 60 },
      {},
      [cap("start", 1000, "2026-11-01"), cap("deposit", 500, "2026-12-10")],
    );
    expect(dec.base).toBe(1600); // 1100 at the start of the month + 500 added
    expect(dec.pct).toBeCloseTo(3.75, 10);
  });

  it("a withdrawal during the month does not shrink that month's base", () => {
    const [nov] = monthlyReturns(
      { "2026-11-09": 100 },
      {},
      [cap("start", 1000, "2026-11-01"), cap("withdrawal", 300, "2026-11-20")],
    );
    expect(nov.base).toBe(1000);
    expect(nov.pct).toBeCloseTo(10, 10);
  });

  it("a losing month is a negative %", () => {
    const [nov] = monthlyReturns({ "2026-11-09": -50 }, {}, [cap("start", 1000, "2026-11-01")]);
    expect(nov.pct).toBeCloseTo(-5, 10);
  });

  it("no capital entered: the profit is shown but there is no %", () => {
    expect(monthlyReturns({ "2026-11-09": 100 }, {}, [])).toEqual([
      { month: "2026-11", profit: 100, base: 0, pct: null },
    ]);
  });

  it("only withdrawals entered: still no %", () => {
    const [nov] = monthlyReturns({ "2026-11-09": 100 }, {}, [cap("withdrawal", 50, "2026-10-01")]);
    expect(nov.pct).toBeNull();
  });

  it("only months with a trading day are listed, oldest first", () => {
    const months = monthlyReturns({ "2026-12-01": 5, "2026-10-05": 5 }, {}, [cap("start", 100, "2026-10-01")]);
    expect(months.map((m) => m.month)).toEqual(["2026-10", "2026-12"]);
  });
});

describe("returnHighlights", () => {
  const m = (month: string, pct: number | null) => ({ month, profit: 0, base: 0, pct });

  it("best, worst and average month", () => {
    const h = returnHighlights([m("2026-09", 4), m("2026-10", -2), m("2026-11", 10)]);
    expect(h.best?.month).toBe("2026-11");
    expect(h.worst?.month).toBe("2026-10");
    expect(h.average).toBeCloseTo(4, 10);
  });

  it("leaves out months with no %, and has no worst with only one month", () => {
    const h = returnHighlights([m("2026-09", null), m("2026-10", 3)]);
    expect(h.best?.month).toBe("2026-10");
    expect(h.worst).toBeNull();
    expect(h.average).toBe(3);
  });

  it("nothing to show", () => {
    expect(returnHighlights([])).toEqual({ best: null, worst: null, average: null });
    expect(returnHighlights([m("2026-09", null)])).toEqual({ best: null, worst: null, average: null });
  });
});
