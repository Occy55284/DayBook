# Chart look "Bold and glowing" Implementation Plan

**Goal:** Restyle the Analytics charts to look B.
**Spec:** docs/superpowers/specs/2026-12-31-chart-look-design.md
**Execution:** done directly in this session.

## Global Constraints
- No new packages, no data or sum changes.
- Stats and Copy report bar charts stay as they are (`BarChart` gets an opt-in `fancy` prop).
- Money on screen goes through `useFmt`, so privacy mode hides it.

## Review Focus
- Losing days / negative total: scale includes them, line and area turn red.
- All zero or empty values: no divide by zero, no NaN in the drawing.
- Privacy mode: no real amounts in gridline labels, key or badge.
- Year / All view: key says "month", not "day".
- Behind target: badge says behind, not over.

## Tasks
- [ ] 1. `lib/chartScale.ts`: `niceTicks(min, max): number[]` (round steps, always includes 0, covers the data) and
      `paceMessage(total, target, x): {amount, kind: "over" | "ahead" | "behind"}`. Test first in `tests/chart-scale.test.ts`.
- [ ] 2. `BarChart fancy`: gridlines, tracks, glow, gold best bar, average line, key. Tests in `tests/bar-chart.test.tsx`.
- [ ] 3. Both running-total charts: gridlines, gradient line, key and badge.
- [ ] 4. Typecheck, tests, build, screenshot the real components, PROGRESS.md, push, draft PR.
