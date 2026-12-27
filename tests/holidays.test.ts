import { describe, expect, it } from "vitest";
import { holidayOn } from "../lib/holidays";
import { missedTradingDays } from "../lib/balance";

describe("holidays", () => {
  it("knows Christmas Day and New Year's Day in any year", () => {
    expect(holidayOn("2026-12-25")?.name).toBe("Christmas Day");
    expect(holidayOn("2031-01-01")?.name).toBe("New Year's Day");
    expect(holidayOn("2026-12-24")).toBeUndefined();
  });

  it("does not count a holiday as a day you forgot to enter", () => {
    expect(missedTradingDays({ "2026-12-24": 10 }, "2026-12-28")).toBe(0);
    expect(missedTradingDays({ "2026-12-23": 10 }, "2026-12-28")).toBe(1); // only the 24th
  });
});
