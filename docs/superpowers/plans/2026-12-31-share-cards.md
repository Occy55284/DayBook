# Share cards implementation plan

Spec: `../specs/2026-12-31-share-card-design.md`. Done directly in one session.

- [ ] Tests first (`tests/share-card-draw.test.ts`): record the text drawn on a fake canvas.
- [ ] Redraw `lib/share-card-draw.ts`: results card, and invite card behind `invite: true`.
- [ ] `components/ShareMonthCard.tsx`: owner-only "Invite people to Daybook" switch, off on every open.
- [ ] Render real cards with made-up data, fix overlaps, run typecheck, tests and build.
- [ ] Update README/PROGRESS and the pull request.

Review focus: money showing while hidden; long amounts; losing weeks; 6-row months; holidays.
