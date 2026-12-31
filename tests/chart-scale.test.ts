import { describe, expect, it } from "vitest";
import { niceTicks, paceMessage } from "../lib/chartScale";

describe("niceTicks", () => {
  it("picks round numbers that cover the data", () => {
    expect(niceTicks(0, 131.16)).toEqual([0, 50, 100, 150]);
    expect(niceTicks(0, 942.35)).toEqual([0, 250, 500, 750, 1000]);
  });
  it("covers losing days and still includes 0", () => {
    expect(niceTicks(-80, 40)).toEqual([-100, -50, 0, 50]);
    expect(niceTicks(-30, -10)).toContain(0);
  });
  it("copes with nothing to show", () => {
    expect(niceTicks(0, 0)).toEqual([0, 1]);
  });
});

describe("paceMessage", () => {
  it("says how far over the target you are", () => {
    expect(paceMessage(942, 800, 1)).toEqual({ amount: 142, kind: "over" });
  });
  it("compares with the dashed line before the target is reached", () => {
    expect(paceMessage(500, 800, 0.5)).toEqual({ amount: 100, kind: "ahead" });
    expect(paceMessage(300, 800, 0.5)).toEqual({ amount: 100, kind: "behind" });
  });
});
