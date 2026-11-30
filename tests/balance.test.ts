import { describe, expect, it } from "vitest";
import {
  balanceBefore, capitalOn, commissionFromBalance, commissionPreview, dayPreview,
  hasLaterEntries, missedTradingDays, parseBalance, pnlFromBalance,
} from "../lib/balance";
import type { CapitalEntry } from "../lib/store";

const cap = (date: string, kind: CapitalEntry["kind"], amount: number): CapitalEntry =>
  ({ id: `${date}-${kind}`, date, kind, amount, note: "" });

// Sun 1 Nov 2026 start of the example: £1,000 in the account.
// Mon 2 Nov +£20, Tue 3 Nov +£30. Sunday 8 Nov commission is not entered yet.
const start = [cap("2026-11-01", "start", 1000)];
const trades = { "2026-11-02": 20, "2026-11-03": 30 };

describe("balanceBefore: what the account held at the end of the day before", () => {
  it("adds the start, the profit so far and takes off commission", () => {
    expect(balanceBefore(start, trades, {}, "2026-11-04")).toBe(1050);
    expect(balanceBefore(start, trades, { "2026-11-08": 15 }, "2026-11-09")).toBe(1035);
  });

  it("ignores the day itself and anything after it", () => {
    expect(balanceBefore(start, trades, {}, "2026-11-03")).toBe(1020);
    expect(balanceBefore(start, trades, {}, "2026-11-02")).toBe(1000);
  });

  it("counts deposits and bonuses in and withdrawals out", () => {
    const all = [...start, cap("2026-11-02", "deposit", 200), cap("2026-11-02", "bonus", 50), cap("2026-11-03", "withdrawal", 100)];
    expect(balanceBefore(all, trades, {}, "2026-11-04")).toBe(1000 + 200 + 50 - 100 + 50);
  });
});

describe("pnlFromBalance: the day's profit or loss from the closing balance", () => {
  it("is today's balance minus yesterday's", () => {
    expect(pnlFromBalance(start, trades, {}, "2026-11-04", 1080)).toBe(30);
  });

  it("a lower balance is a loss", () => {
    expect(pnlFromBalance(start, trades, {}, "2026-11-04", 1010)).toBe(-40);
  });

  it("a deposit that day is not profit", () => {
    const all = [...start, cap("2026-11-04", "deposit", 100)];
    expect(pnlFromBalance(all, trades, {}, "2026-11-04", 1180)).toBe(30);
  });

  it("a withdrawal that day is not a loss", () => {
    const all = [...start, cap("2026-11-04", "withdrawal", 50)];
    expect(pnlFromBalance(all, trades, {}, "2026-11-04", 1030)).toBe(30);
  });

  it("starts from the balance after the Sunday commission", () => {
    // Week made £50, 30% = £15 taken on Sunday 8 Nov. Monday 9 Nov closes £26 higher.
    expect(pnlFromBalance(start, trades, { "2026-11-08": 15 }, "2026-11-09", 1061)).toBe(26);
  });

  it("covers every day since the last entry when a day was missed", () => {
    // Nothing entered for Wed 4 Nov; Thu 5 Nov's figure holds both days.
    expect(pnlFromBalance(start, trades, {}, "2026-11-05", 1100)).toBe(50);
  });

  it("has no floating-point crumbs", () => {
    const small = [cap("2026-11-01", "start", 100.1)];
    expect(pnlFromBalance(small, {}, {}, "2026-11-02", 100.3)).toBe(0.2);
    expect(pnlFromBalance(small, { "2026-11-02": 0.1 }, {}, "2026-11-03", 100.4)).toBe(0.2);
  });
});

describe("commissionFromBalance: the commission from the balance after it was taken", () => {
  it("is the Friday balance minus the Sunday balance", () => {
    expect(commissionFromBalance(start, trades, {}, "2026-11-08", 1035)).toBe(15);
  });

  it("does not count an existing commission on that Sunday twice", () => {
    expect(commissionFromBalance(start, trades, { "2026-11-08": 12 }, "2026-11-08", 1035)).toBe(15);
  });

  it("a deposit on the Sunday is not part of the commission", () => {
    const all = [...start, cap("2026-11-08", "deposit", 100)];
    expect(commissionFromBalance(all, trades, {}, "2026-11-08", 1135)).toBe(15);
  });

  it("comes out negative when the balance went up", () => {
    expect(commissionFromBalance(start, trades, {}, "2026-11-08", 1060)).toBe(-10);
  });
});

describe("capitalOn", () => {
  it("is the net money in or out on exactly that day", () => {
    const all = [cap("2026-11-04", "deposit", 100), cap("2026-11-04", "withdrawal", 30), cap("2026-11-05", "deposit", 999)];
    expect(capitalOn(all, "2026-11-04")).toBe(70);
    expect(capitalOn(all, "2026-11-06")).toBe(0);
  });
});

describe("missedTradingDays", () => {
  it("is 0 for the very first entry and for back-to-back days", () => {
    expect(missedTradingDays({}, "2026-11-04")).toBe(0);
    expect(missedTradingDays(trades, "2026-11-04")).toBe(0);
  });

  it("counts Monday-Friday days with nothing entered", () => {
    expect(missedTradingDays(trades, "2026-11-05")).toBe(1); // Wed 4 Nov missing
    expect(missedTradingDays(trades, "2026-11-06")).toBe(2); // Wed and Thu
  });

  it("does not count the weekend", () => {
    expect(missedTradingDays({ "2026-11-06": 10 }, "2026-11-09")).toBe(0); // Fri -> Mon
    expect(missedTradingDays({ "2026-11-05": 10 }, "2026-11-09")).toBe(1); // Thu -> Mon: Fri missed
  });
});

describe("hasLaterEntries", () => {
  it("is true only when a later day has an entry", () => {
    expect(hasLaterEntries(trades, "2026-11-02")).toBe(true);
    expect(hasLaterEntries(trades, "2026-11-03")).toBe(false);
  });
});

describe("parseBalance", () => {
  it("reads numbers, with or without commas", () => {
    expect(parseBalance("1080")).toBe(1080);
    expect(parseBalance(" 5,240.50 ")).toBe(5240.5);
    expect(parseBalance("0")).toBe(0);
  });
  it("tells empty from not-a-number, and refuses negatives", () => {
    expect(parseBalance("")).toBeNull();
    expect(parseBalance("   ")).toBeNull();
    expect(parseBalance("abc")).toBe("bad");
    expect(parseBalance("-5")).toBe("bad");
    expect(parseBalance("1e999")).toBe("bad");
  });
});

describe("dayPreview", () => {
  it("is empty or bad until a real balance is typed", () => {
    expect(dayPreview(start, trades, {}, "2026-11-04", "")).toEqual({ kind: "empty" });
    expect(dayPreview(start, trades, {}, "2026-11-04", "x")).toEqual({ kind: "bad" });
  });

  it("with no balance in Daybook yet, the first balance becomes the starting balance", () => {
    expect(dayPreview([], {}, {}, "2026-11-04", "5240")).toEqual({ kind: "start", balance: 5240 });
  });

  it("otherwise shows the profit or loss, and flags missed days and later entries", () => {
    expect(dayPreview(start, trades, {}, "2026-11-05", "1100")).toEqual({
      kind: "pnl", pnl: 50, previous: 1050, missedDays: 1, laterEntries: false,
    });
    expect(dayPreview(start, trades, {}, "2026-11-02", "1030")).toMatchObject({ kind: "pnl", pnl: 30, laterEntries: true });
  });
});

describe("commissionPreview", () => {
  it("shows the commission worked out, the week's profit and the 30% suggestion", () => {
    expect(commissionPreview(start, trades, {}, "2026-11-08", "1035", 30)).toEqual({
      kind: "ok", commission: 15, weekProfit: 50, suggested: 15,
    });
  });

  it("warns when the balance is higher than Friday's, which cannot be commission", () => {
    expect(commissionPreview(start, trades, {}, "2026-11-08", "1060", 30)).toEqual({ kind: "too-high", gain: 10 });
  });

  it("needs a balance in Daybook first, and handles empty or bad text", () => {
    expect(commissionPreview([], {}, {}, "2026-11-08", "1035", 30)).toEqual({ kind: "needs-start" });
    expect(commissionPreview(start, trades, {}, "2026-11-08", "", 30)).toEqual({ kind: "empty" });
    expect(commissionPreview(start, trades, {}, "2026-11-08", "x", 30)).toEqual({ kind: "bad" });
  });
});
