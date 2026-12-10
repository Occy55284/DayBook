import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { currencySymbol, isCurrency, money, moneyParts } from "../lib/format";
import { makeFmt } from "../lib/privacy";
import { DEFAULT_SETTINGS } from "../lib/store";
import Money from "../components/Money";

describe("the £ / € switch", () => {
  it("pounds stay the default, so nothing changes for anyone who never touches the switch", () => {
    expect(DEFAULT_SETTINGS.currency).toBe("GBP");
    expect(money(1234.5)).toBe("£1,234.50");
    expect(makeFmt(false).money(1234.5)).toBe("£1,234.50");
  });

  it("euros only change the symbol: same digits, same separators, no conversion", () => {
    expect(money(1234.5, "EUR")).toBe("€1,234.50");
    expect(money(-12.5, "EUR")).toBe("-€12.50");
    expect(money(41.1, "EUR")).toBe("€41.10");
    // The digits are identical to the pounds version.
    expect(money(987654.32, "EUR").replace("€", "")).toBe(money(987654.32, "GBP").replace("£", ""));
  });

  it("never shows -€0.00", () => {
    expect(money(-0.001, "EUR")).toBe("€0.00");
    expect(money(0, "EUR")).toBe("€0.00");
  });

  it("splits euros into pieces for the big totals", () => {
    expect(moneyParts(1234.5, "EUR")).toEqual({ sign: "", symbol: "€", whole: "1,234", pence: ".50" });
    expect(moneyParts(-5, "EUR").sign).toBe("-");
  });

  it("gives the bare symbol for labels", () => {
    expect(currencySymbol()).toBe("£");
    expect(currencySymbol("GBP")).toBe("£");
    expect(currencySymbol("EUR")).toBe("€");
  });

  it("only accepts the two known currencies when reading a saved value", () => {
    expect(isCurrency("GBP")).toBe(true);
    expect(isCurrency("EUR")).toBe(true);
    for (const bad of ["USD", "eur", "", null, undefined, 5]) expect(isCurrency(bad)).toBe(false);
  });

  it("every formatter follows the choice", () => {
    const f = makeFmt(false, "EUR");
    expect(f.money(1234.5)).toBe("€1,234.50");
    expect(f.moneyCompact(1000)).toBe("€1,000");
    expect(f.moneyCompact(1250.5)).toBe("€1,250.50");
    expect(f.parts(1234.5).symbol).toBe("€");
    expect(f.signed(41.1)).toBe("+41.10"); // the small cell figures never had a symbol
  });

  it("privacy mode in euros shows € and dots, and no digit survives", () => {
    const f = makeFmt(true, "EUR");
    expect(f.money(100)).toBe("€•••••");
    expect(f.moneyCompact(1000)).toBe("€•••••");
    expect(f.parts(100).symbol).toBe("€");
    for (const n of [0, 5, -5, 74.35, 1234.5, 987654.32]) {
      for (const out of [f.money(n), f.moneyCompact(n), JSON.stringify(f.parts(n))]) {
        expect(out, `${n} -> ${out}`).not.toMatch(/[0-9]/);
      }
    }
  });

  it("the big total component still defaults to pounds outside the app", () => {
    expect(renderToStaticMarkup(createElement(Money, { value: 1234.5 }))).toContain("£1,234");
  });
});
