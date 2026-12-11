import { describe, expect, it } from "vitest";
import { HIDEABLE_CARDS, cleanHidden, isHidden, toggleHidden } from "../lib/cards";
import { DEFAULT_SETTINGS } from "../lib/store";

describe("hiding Insights cards", () => {
  it("shows everything by default, so nothing changes for existing customers", () => {
    expect(DEFAULT_SETTINGS.hiddenCards).toEqual([]);
    expect(HIDEABLE_CARDS.every((c) => !isHidden(DEFAULT_SETTINGS.hiddenCards, c.id))).toBe(true);
  });

  it("never lets the Net P&L card be hidden", () => {
    expect(HIDEABLE_CARDS.map((c) => c.id)).not.toContain("net");
    expect(cleanHidden(["net", "streak"])).toEqual(["streak"]);
  });

  it("toggling hides a card, then shows it again", () => {
    const hidden = toggleHidden([], "streak");
    expect(hidden).toEqual(["streak"]);
    expect(isHidden(hidden, "streak")).toBe(true);
    expect(toggleHidden(hidden, "streak")).toEqual([]);
  });

  it("toggling one card leaves the others alone and does not change the old list", () => {
    const before = ["capital"];
    const after = toggleHidden(before, "lot");
    expect(after).toEqual(["capital", "lot"]);
    expect(before).toEqual(["capital"]);
  });

  it("cleans odd saved values instead of breaking the page", () => {
    expect(cleanHidden(null)).toEqual([]);
    expect(cleanHidden("streak")).toEqual([]);
    expect(cleanHidden(["streak", "streak", "nonsense", 5])).toEqual(["streak"]);
  });
});
