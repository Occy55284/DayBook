# Share cards: app first

Status: waiting for the owner's approval.

## Why
The week and month share cards should make people who have never heard of Daybook want it.
Anyone interested messages the person who shared the card. Joining stays invite-only.

## Approaches
Layouts considered (drawn as week and month cards):
- 1, big number: win rate is the star. Eye-catching, but leads with performance.
- 2, scoreboard: "3 of 4 green days". Easy to read, says little about the app.
- **3, app first (chosen by the owner):** a headline about Daybook, with the week or month as the example.

How to build it: redraw the picture in `lib/share-card-draw.ts`. The figures behind it
(`lib/share-card.ts`) and the pop-up (hide amounts, colour choice, Save, Share) stay.

## The card, top to bottom
1. Logo, "DAYBOOK", and the week's dates or the month.
2. "Every trading day, written down." with "Your calendar, your totals, your patterns." under it,
   placed to leave no large gap.
3. A glass panel, slightly tilted. Week: five day tiles. Month: the Monday to Friday calendar.
   Under it: green days, red days and win rate.
4. A blue invitation button shape, and the web address.

## Decisions made for the owner (change any of them)
- The owner's card says "Message me for an invite". Other members cannot make invite codes,
  so theirs says "Ask me about Daybook".
- Amounts stay hidden unless unticked. When shown, they are small: the total (marked before or
  after commission) and each day's figure on the week card.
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
  and shown, including a losing week and a long amount, with nothing overlapping.

## Note for advertising (next, separate piece)
Posts that use trading profits to attract people can count as regulated financial promotion in
the UK. Worth checking before promoting widely. The privacy policy describes a personal project.
