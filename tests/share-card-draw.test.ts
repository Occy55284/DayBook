import { describe, expect, it } from "vitest";
import { buildShareCard, buildWeekShareCard } from "@/lib/share-card";
import { drawShareCard } from "@/lib/share-card-draw";

// A stand-in canvas that only remembers what text was drawn.
function drawn(model: Parameters<typeof drawShareCard>[1], opts: { hideAmounts: boolean; invite?: boolean }) {
  const text: string[] = [];
  const gradient = { addColorStop() {} };
  const ctx = new Proxy({} as Record<string, unknown>, {
    get(t, key: string) {
      if (key === "fillText") return (s: string) => text.push(s);
      if (key === "measureText") return (s: string) => ({ width: s.length * 8 });
      if (key.startsWith("create")) return () => gradient;
      return key in t ? t[key] : () => {};
    },
  });
  drawShareCard(ctx as unknown as CanvasRenderingContext2D, model, { logo: null, ...opts });
  return text.join(" | ");
}

const trades = { "2026-12-28": 64.2, "2026-12-29": -21.4, "2026-12-30": 99.8, "2026-12-31": 1234.56 };
const week = buildWeekShareCard(trades, {}, new Date(2026, 11, 28));
const month = buildShareCard(trades, {}, 2026, 11);

describe("share card drawing", () => {
  for (const [name, model] of [["week", week], ["month", month]] as const) {
    for (const invite of [false, true]) {
      it(`${name}${invite ? " invite" : ""} card shows no money while amounts are hidden`, () => {
        const text = drawn(model, { hideAmounts: true, invite });
        expect(text).not.toMatch(/[£€]|64|21\.4|99|1,2|1,3/);
      });
    }
  }

  it("the normal card shows the score and no sales message", () => {
    const text = drawn(week, { hideAmounts: true });
    expect(text.replaceAll(" | ", "")).toContain("GREEN DAYS"); // spaced headings are drawn a letter at a time
    expect(text).toContain("1 red day · 75% win rate");
    expect(text).not.toMatch(/invite|written down/i);
  });

  it("the invite card has the headline and how to join", () => {
    const text = drawn(week, { hideAmounts: true, invite: true });
    expect(text).toContain("Every trading day,");
    expect(text).toContain("Message me for an invite");
  });

  it("shows the total and each day when amounts are on", () => {
    const text = drawn(week, { hideAmounts: false });
    expect(text).toContain("+£1,377.16 before commission");
    expect(text).toContain("-£21.40");
  });

  it("keeps the holiday icon on a day with nothing entered", () => {
    expect(drawn(week, { hideAmounts: true })).toContain("🎉");
    expect(drawn(month, { hideAmounts: true })).toContain("🎄");
  });
});
