import { describe, expect, it } from "vitest";
import { combinedBalance } from "../lib/capital";
import type { AccountSnapshot } from "../lib/capital";
import type { CapitalEntry } from "../lib/store";

const start = (amount: number): CapitalEntry[] => [{ id: "s", date: "2026-11-01", kind: "start", amount, note: "" }];
const snap = (amount: number | null, trades: Record<string, number> = {}, currency: "GBP" | "EUR" = "GBP"): AccountSnapshot => ({
  currency,
  capital: amount === null ? [] : start(amount),
  trades,
  commissions: {},
});

describe("combinedBalance: all accounts added together", () => {
  it("adds each account's value (start + profit after commission)", () => {
    const r = combinedBalance({ "Main Account": snap(1000, { "2026-11-02": 50 }), "Account 2": snap(500) });
    expect(r.total).toBe(1550);
    expect(r.counted).toBe(2);
    expect(r.missing).toEqual([]);
    expect(r.mixedCurrency).toBe(false);
    expect(r.currency).toBe("GBP");
  });

  it("leaves out an account with no starting balance yet, and says which", () => {
    const r = combinedBalance({ "Main Account": snap(1000), "Account 2": snap(null) });
    expect(r.total).toBe(1000);
    expect(r.counted).toBe(1);
    expect(r.missing).toEqual(["Account 2"]);
  });

  it("gives no total when no account has a balance yet", () => {
    const r = combinedBalance({ "Main Account": snap(null), "Account 2": snap(null) });
    expect(r.total).toBeNull();
    expect(r.counted).toBe(0);
  });

  it("refuses to add £ and € together (amounts are never converted)", () => {
    const r = combinedBalance({ "Main Account": snap(1000), "Account 2": snap(500, {}, "EUR") });
    expect(r.total).toBeNull();
    expect(r.mixedCurrency).toBe(true);
  });

  it("handles a negative account", () => {
    const r = combinedBalance({ "Main Account": snap(100, { "2026-11-02": -150 }), "Account 2": snap(500) });
    expect(r.total).toBe(450);
  });
});
