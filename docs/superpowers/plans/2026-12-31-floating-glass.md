# Floating glass implementation plan

**Goal:** restyle Daybook as floating glass, per `../specs/2026-12-31-floating-glass-design.md`.
**Approach:** CSS only (`app/terminal.css`, `app/globals.css`), with shared glass values defined once.
**Execution:** done directly in one session. CSS has no unit tests, so each task is checked by screenshots.

**Constraints:** no new libraries; no live blur on cards; dark only; no changes to sums, data or
sign-in; layout and wording stay the same; share picture and legal text styling stay.

**Review focus:** text contrast on tinted rows and month squares; the today highlight staying visible;
long amounts at 360px width; bottom bar and pop-ups covering content; reduced-motion users.

- [ ] Task 1: take "before" screenshots with sample data (fake session, no real database).
- [ ] Task 2: glass values, page background and card surfaces; remove brackets, `//` and grid paper.
- [ ] Task 3: buttons, switches, inputs, bottom bar and pop-ups.
- [ ] Task 4: "after" screenshots, fix what they show, run typecheck, tests and build.
- [ ] Task 5: update README/PROGRESS, mark the design approved, push.
