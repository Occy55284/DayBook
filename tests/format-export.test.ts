import { describe, expect, it } from "vitest";
import { buildCsv, exportFilename } from "../lib/export";
import { money, signed } from "../lib/format";

describe("money is shown in pounds", () => {
  it("uses £ with two decimals and thousands separators", () => {
    expect(money(1234.5)).toBe("£1,234.50");
    expect(money(41.1)).toBe("£41.10");
  });

  it("shows losses with a minus sign in front", () => {
    expect(money(-12.5)).toBe("-£12.50");
  });

  it("never shows -£0.00", () => {
    expect(money(0)).toBe("£0.00");
    expect(money(-0.001)).toBe("£0.00");
    expect(money(0.004)).toBe("£0.00");
  });

  it("signed (for tight spaces) has no symbol", () => {
    expect(signed(41.1)).toBe("+41.10");
    expect(signed(-5)).toBe("-5.00");
  });
});

describe("CSV export", () => {
  it("lists trades and commissions, oldest first, with lot sizes", () => {
    const csv = buildCsv(
      { "2026-11-10": 25.69, "2026-11-09": 41.1 },
      { "2026-11-09": 0.01 },
      { "2026-11-15": 39.89 }
    );
    expect(csv).toBe(
      "date,type,amount,lot_size,closing_balance,note\n" +
        "2026-11-09,trade,41.1,0.01,,\n" +
        "2026-11-10,trade,25.69,,,\n" +
        "2026-11-15,commission,39.89,,,\n"
    );
  });

  it("puts a trade before a commission on the same date", () => {
    const lines = buildCsv({ "2026-11-15": 3 }, {}, { "2026-11-15": 1 }).trim().split("\n");
    expect(lines[1]).toContain(",trade,");
    expect(lines[2]).toContain(",commission,");
  });

  it("is just the header when there is nothing", () => {
    expect(buildCsv({}, {}, {})).toBe("date,type,amount,lot_size,closing_balance,note\n");
  });

  it("names the file with today's date", () => {
    expect(exportFilename(new Date(2026, 10, 5))).toBe("daybook-export-2026-11-05.csv");
  });
});

describe("buildCsv with capital", () => {
  it("adds one row per capital entry, using its kind as the type", () => {
    const lines = buildCsv(
      { "2026-11-02": 10 }, {}, {},
      [
        { id: "a", date: "2026-11-01", kind: "start", amount: 1000, note: "" },
        { id: "b", date: "2026-11-02", kind: "bonus", amount: 50, note: "welcome" },
        { id: "c", date: "2026-11-09", kind: "withdrawal", amount: 200, note: "" },
      ]
    ).trim().split("\n");
    expect(lines).toEqual([
      "date,type,amount,lot_size,closing_balance,note",
      "2026-11-01,start,1000,,,",
      "2026-11-02,trade,10,,,",
      "2026-11-02,bonus,50,,,",
      "2026-11-09,withdrawal,200,,,",
    ]);
  });
  it("still works with no capital argument", () => {
    expect(buildCsv({ "2026-11-02": 10 }, {}, {})).toBe("date,type,amount,lot_size,closing_balance,note\n2026-11-02,trade,10,,,\n");
  });
});

describe("buildCsv with closing balances", () => {
  it("fills closing_balance only for trading days entered as a balance", () => {
    const csv = buildCsv(
      { "2026-11-09": 41.1, "2026-11-10": 25.69 },
      { "2026-11-09": 0.01 },
      { "2026-11-15": 39.89 },
      [{ id: "a", date: "2026-11-08", kind: "start", amount: 1000, note: "" }],
      { "2026-11-10": 1066.79 }
    );
    expect(csv).toBe(
      "date,type,amount,lot_size,closing_balance,note\n" +
        "2026-11-08,start,1000,,,\n" +
        "2026-11-09,trade,41.1,0.01,,\n" +
        "2026-11-10,trade,25.69,,1066.79,\n" +
        "2026-11-15,commission,39.89,,,\n"
    );
  });
});

describe("buildCsv with day notes", () => {
  const row = (note: string) => buildCsv({ "2026-11-09": 5 }, {}, {}, [], {}, { "2026-11-09": note }).split("\n").slice(1).join("\n");
  it("quotes a note so commas, quotes and line breaks stay in one box", () => {
    expect(row('News, "big" day\nvolatile')).toBe('2026-11-09,trade,5,,,"News, ""big"" day\nvolatile"\n');
  });
  it("stops a note being run as a spreadsheet formula", () => {
    expect(row("=1+1")).toBe('2026-11-09,trade,5,,,"\'=1+1"\n');
  });
});
