# Share cards: results, plus an invite version

Status: approved by the owner, 2026-12-31.

## Why
People sharing their week or month want to show their results, not an advert. The owner also wants a
version that makes strangers want Daybook; they message the owner. Joining stays invite-only.

## Approaches
Layouts considered (drawn as week and month cards):
- 1, big number: win rate is the star. Eye-catching, but leads with performance.
- 2, scoreboard: "3 of 4 green days". Easy to read, says little about the app.
- 3, app first: a headline about Daybook, with the week or month as the example.

**Chosen by the owner:** 2 as the normal card, and 3 as an invite card that only the owner can switch on.

How to build it: redraw the picture in `lib/share-card-draw.ts`. The figures behind it
(`lib/share-card.ts`) and the pop-up (hide amounts, colour choice, Save, Share) stay.

## The two cards
Both: logo, "DAYBOOK", the week's dates or month, a glass panel (week: five day tiles; month: the
Monday to Friday calendar) and the web address.

**Results card (everyone, the normal one):** a big "3 / 4 green days" score over the panel, with
red days and win rate under it. No sales message.

**Invite card (owner only):** "Every trading day, written down." and "Your calendar, your totals,
your patterns.", placed to leave no large gap; the panel (straight; the owner did not like the first, tilted version) with green days, red days
and win rate; a "Message me for an invite" button shape.

## Decisions
- The share window gets an "Invite people to Daybook" switch, shown only to the owner (the same
  admin check the invite codes use). It starts off every time.
- Amounts stay hidden unless unticked. When shown, they are small: the total (marked before or
  after commission) and each day's figure on the week card.
- "INVITE ONLY" comes off the results card; the address stays.
- Christmas Day and New Year's Day keep their icons.
- The four colour choices stay. Losses stay red.
- The rocket, line chart, "Solid week" tag, streak badge and best-day box go.
- The opening animation becomes a simple fade and rise. Reduced-motion users get none.
- It joins the floating glass pull request, so both go live together.

## Not changing
Saved data, sums, invite rules and sign-in.

## Done when
- Typecheck, tests and build pass.
- The owner has seen real pictures from the app (made-up data): week and month, amounts hidden
  and shown, both versions, including a losing week and a long amount, with nothing overlapping.

## Note for advertising (next, separate piece)
Posts that use trading profits to attract people can count as regulated financial promotion in
the UK. Worth checking before promoting widely. The privacy policy describes a personal project.
