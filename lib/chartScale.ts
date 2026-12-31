// Round money steps for the gridlines behind a chart, e.g. 0, 50, 100, 150. Always includes 0.
export function niceTicks(min: number, max: number): number[] {
  const low = Math.min(0, min);
  const high = Math.max(0, max);
  if (low === high) return [0, 1];
  const rough = (high - low) / 4;
  const power = 10 ** Math.floor(Math.log10(rough));
  const step = [1, 2, 2.5, 5, 10].map((m) => m * power).find((s) => s >= rough)!;
  const ticks: number[] = [];
  for (let i = Math.floor(low / step); i <= Math.ceil(high / step); i++) ticks.push(Math.round(i * step * 100) / 100);
  return ticks;
}

// How you are doing against your monthly target, for the badge under the running total.
// x is how far through the month's trading days you are (0 to 1), the same as the dashed line.
export type Pace = { amount: number; kind: "over" | "ahead" | "behind" };

export function paceMessage(total: number, target: number, x: number): Pace {
  if (total >= target) return { amount: total - target, kind: "over" };
  const diff = total - target * x;
  return { amount: Math.abs(diff), kind: diff >= 0 ? "ahead" : "behind" };
}
