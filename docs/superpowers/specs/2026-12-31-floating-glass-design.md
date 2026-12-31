# Floating glass: Daybook's new-year look

Status: approved by the owner, 2026-12-31.

## Why
The owner wants a fresh look for the new year, with cards that feel 3D and less bland.

## Approaches
Looks considered (drawn side by side with today's):
- A, chunky keys: thick coloured edges. Very solid, but heavy.
- **B, floating glass (chosen by the owner):** rounded see-through cards with soft shadows.
- C, 3D terminal: today's style with bevels. Smallest change, least fresh.

How to build it: change the styling files only (`app/terminal.css`, and `app/globals.css` where
needed). No page or component is rebuilt, and no third-party design library is added.

## What changes
- Cards, day rows, Week/Month/Year/All switches, month squares, year and all-time tiles, account
  strip, pop-up boxes and the bottom bar become rounded glass with a bright top edge and a soft
  shadow underneath.
- Soft blue and violet light behind the page, so the glass has something to show through.
- Buttons get a matching raised, rounded shape and press down slightly when tapped.
- Today's row stands a little forward with a blue edge.

## Decisions made for the owner (change any of them)
- Green and red rows keep a light tint as well as a coloured glow, so wins and losses still read
  at a glance.
- The corner brackets, the `//` before headings and the grid-paper background go.
- The lettering, logo, blue brand colour and blinking cursor stay.
- The glass effect is made with gradients and shadows, not live blurring, to stay quick on phones.
- Still dark only.

## Not changing
- Any sums, saved data or sign-in behaviour.
- Screen layout and wording.
- The share-your-month picture, and the privacy and terms text styling.

## Done when
- Typecheck, tests and build pass.
- The owner has seen screenshots (sample data) of Calendar, Analytics, Insights, Settings, a
  pop-up and the sign-in screen at phone width.
- Text stays easy to read on every card.
