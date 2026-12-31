# Progress Log

Newest entry first.

## 2026-12-31 — Bolder Analytics charts

- Daily profit & loss: money gridlines, faint track behind each bar, glow, gold best bar, dotted average line and a key.
- Running total: money gridlines, thicker blue-to-green line (red when down), key and an over / ahead / behind badge.
- Privacy mode hides the new amounts. The Insights weekday chart has the same look, with the best weekday gold in the chart and table. Copy report is unchanged.

## 2026-12-31 — Two small display fixes
**Done**
- A minus sign can no longer end up on a different line from its amount (an invisible word joiner, added in `lib/privacy.ts`).
  Downloads and the share picture are unchanged.
- Very narrow phones (320px): the Week, Year, Analytics and Insights screens no longer slide sideways (`app/terminal.css`).
- Checked at 320, 360 and 390px wide with made-up data; not tried on a real phone.

## 2026-12-31 — Share cards: a results card, plus an invite card for the owner
**Why:** to get new people interested, without putting an advert on every member's results.

**Done**
- Redrew the week and month cards in the floating glass style (`lib/share-card-draw.ts`).
- **Results card** (everyone): green-days score, red days and win rate, and the week or month. No sales message.
- **Invite card** (owner only, "Invite people to Daybook" switch, off each time): headline about the app and
  "Message me for an invite". Members can't make invite codes, so they are not offered it.
- Amounts still hidden unless unticked. Removed the rocket, line chart, vibe tag, streak badge, best-day box and
  "INVITE ONLY" badge. Fixes a losing day's amount overlapping the day name on the old week card.
- New tests (`tests/share-card-draw.test.ts`): no money is drawn while amounts are hidden.

**Notes / next**
- Advertising is a separate, later piece. Check UK financial promotion rules before promoting widely (profits used
  to attract people can count), and revisit the privacy policy, which describes a personal project.
- Checked with made-up data; not yet tried on a real phone.

## 2026-12-31 — New "floating glass" look
**Done**
- Owner chose "floating glass" (after comparing chunky keys, floating glass and a 3D terminal as pictures).
  It replaces the "Terminal" look: rounded see-through cards with soft shadows over blue and violet light,
  pill-shaped switches and buttons, and a floating bottom bar.
- Green and red day rows keep a light tint. Corner brackets, `//` before headings and grid paper are gone.
  Font, logo, brand colour and blinking cursor stay.
- Styling is in `app/terminal.css` (file name kept). Design note and plan are in `docs/superpowers/`.

**Notes / decisions**
- Glass is made with gradients and shadows, not live blur, so it stays quick on phones.
- The share-your-month picture was redrawn separately the same day (see above).
- Checked with screenshots at 390px and 360px wide using made-up data; not yet seen on a real phone.

## 2026-12-29 — Christmas on the share card
**Done**
- The month and week share cards mark Christmas Day (🎄 XMAS) and New Year's Day (🎉 NEW YEAR) when nothing is entered. No database changes.

## 2026-12-27 — Holiday labels
**Done**
- Christmas Day and New Year's Day are labelled when nothing is entered (Week list and Month grid), from `lib/holidays.ts`.
- The closing-balance "nothing entered for N days" message no longer counts them. No database changes.

## 2026-12-27 — Day notes
**Done**
- Optional note (up to 200 characters) on any trading day, written in the day pop-up. Shown in the Week list (hidden in privacy
  mode), as a dot on the Month grid, and as a new last column `note` in the CSV download. Privacy policy text mentions notes.
- A note is stored with the day's result, so Save is disabled if there is a note but no result.

**Database: do this BEFORE merging**
- `alter table public.pnl_entries add column if not exists note text check (note is null or char_length(note) <= 200);`
  Without it the app cannot load entries.

## 2026-12-26 — One date style, shorter Analytics and Insights
**Done**
- Dates read "Mon 21 Dec" everywhere (helpers `formatDate` / `dayMonth` in `lib/dates.ts`); week ranges read "21 – 25 Dec 2026", including on the share card.
- **Analytics** has two buttons: **Results** (totals, target, share, tiles, charts) and **My money** (return on your money, lot size).
- **Insights** has two buttons: **Weekdays** and **Copy trader** (`components/PageTabs.tsx`). Customise lists only the cards in the section on screen.
- The "Add your starting balance" link opens My money.

---

## 2026-12-26 — Year view: dash for empty months
**Done** (`components/CalendarView.tsx`)
- A month with nothing entered shows a grey dash instead of a green zero. A month that really broke even still shows the zero.

---

## 2026-12-26 — Brighter grey text
**Done** (`app/terminal.css`)
- The grey text colour is lighter (`--muted`), and the two dimmest labels ("Upcoming" and the target ring's "tick = pace") are lifted too. Easier to read on a phone.

---

## 2026-12-26 — Week view: daily trades moved higher
**Done**
- In the Week **List** view the week summary card ("Solid week") now sits below the days and the commission row, so the trades show sooner (`components/CalendarView.tsx`). Month view unchanged.
- The **Total P&L** card is shorter on the Week view only (`.total-card.compact`).
- Typecheck, tests and build pass; checked in a phone-sized browser with made-up data.

---

## 2026-12-26 — Four display fixes after a review of the app
**Done**
- Bar charts showed small dots instead of bars: the chart bars shared the class name `bar` with the progress bars, whose fixed height squashed them. They are now `chart-bar`.
- Month view was a few pixels too wide on a phone, cutting off Friday. The five columns can now shrink to fit.
- The **Customise** button now matches the app's style.
- Removed "Accounts and goals are coming soon" from Settings.
- Typecheck, tests and build pass; checked in a phone-sized browser with made-up data (not on a real phone).

**Ideas not started:** show the week's days higher up, brighter grey text, calmer empty months in Year view, shorter Analytics and Insights pages, one date style everywhere.

---

## 2026-12-21 — Combined total of all accounts
**Why:** with two accounts, the customer wanted to see one overall total.

**Done**
- When you have more than one account, an **All accounts** strip appears under "Account value" with the two (or more) accounts added together, plus a small list of each account's own value (`components/AllAccountsView.tsx`, shown from `components/AccountStrip.tsx`).
- The adding-up is `combinedBalance` in `lib/capital.ts`: each account's value is the same number as its "Account value" (own money + bonus + profit after commission - withdrawals).
- `useEveryAccount` in `lib/store.ts` reads every account's numbers (read-only, no database change). The account on screen uses its live numbers, so the total moves as soon as you save a trade; the other accounts are re-read each time you switch account.
- An account with no starting balance yet is left out of the total and shown as "no starting balance". Privacy mode turns the amounts into dots.
- **£ and € are never added together** (the app never converts): if your accounts use different symbols, the strip says so instead of showing a wrong total.
- Tests in `tests/combined-balance.test.ts`; all tests, typecheck and the build pass.

**Not done / to know**
- Not tried in a real browser against the live database yet (sign-in needs a real account).
- Only the value total is combined. Profit, calendar and analytics still show one account at a time.

---

## 2026-12-20 — New lightning-bolt logo
**Done** (#84)
- The bull and bear logo is replaced by the lightning-bolt design.
- `public/logo-mark.png` is the bolt on its own (header, sign-in screen, share card), with the name written as text next to it.
- `app/icon.png` and `app/apple-icon.png` are the full logo with the name (browser tab and phone home screen).

---

## 2026-12-18 — Two (or more) separate trading accounts
**Why:** the broker asked for the copy trading accounts to be split, so Daybook needs a second account that is fully separate from the first.

**Done**
- **Account buttons** under the logo on every signed-in screen (`components/AccountSwitcher.tsx`): tap one to switch, or **+ Add account** to create another (up to 10). The choice is remembered on this device.
- **Fully separate:** each account has its own days, commissions, money in/out, commission %, monthly target, currency and hidden Insights cards. Every screen (Calendar, Analytics, Statistics, Capital, Copy report, Settings) shows only the account on screen.
- **Nothing to migrate:** every table already had an `account` column, and all existing data is in "Main Account". An account exists once it has a settings row, so there is no new table and no database change. A new account starts empty, with the same £ / € symbol as the one you were on and the default 30% commission.
- Switching account never shows the old account's numbers: screens wait until the new account has loaded. A save that fails after you've switched can't change the account you're now on.
- The data download is named for the account (Main Account keeps the old file name). The "target hit" celebration is remembered per account.
- Tests added in `tests/accounts.test.ts`; all tests and the build pass.

**Not done / to know**
- Not tried in a real browser against the live database yet (sign-in needs a real account).
- (Update 2026-12-21: a combined total now exists, see above.) No rename or delete of a single account yet (deleting your whole login still removes everything).

---

## 2026-12-17 — Share card makeover: LED-meter day bars
**Why:** the customer found the five big green boxes on the week share card plain, and wanted the card, which advertises Daybook, to be eye-catching and informative.

**Done** (`lib/share-card-draw.ts`)
- **Week card:** the big green boxes are now a glowing "LED meter" for each day. Green days light up segments upward, red days light them downward, and the height follows the size of the day. The best day gets a gold star and a lit-up label. A day with nothing logged shows an empty meter with a dash. The meters fill in one after another while the card opens. With "Hide amounts" on, each day shows only a ▲ or ▼, never money.
- **No line or rocket on the week card:** the customer felt it repeated what the bars show (its end point is the big number). Its space now makes the day bars much taller. The month card keeps its line, rocket and heat map.
- **Honest commission label:** the card used to always say "after commission", even before the Sunday commission was logged. It now says "before commission" until a commission is logged in that week (or month), then "after commission" (`commissionTaken` in `lib/share-card.ts`, with tests).
- **Whole card:** a bigger main number, a faint starfield, a stronger glow behind the number, a "TRADING JOURNAL" tagline under the name, the three stats now in their own panels, and a tidier footer with the web address and an "INVITE ONLY" badge.
- **Month card:** unchanged apart from the shared polish. It keeps its calendar heat map and running-total line.

## 2026-12-16 — Withdraw button
**Done** (#81, `components/CapitalView.tsx`)
- A **Withdraw** button next to **Add capital** on the "Return on your money" card opens the same form, already set to Withdrawal.
- It warns, but does not stop you, if the amount is more than the account balance.
- Withdrawals do not change your profit or % return.

---

## 2026-12-15 — Chart polish
**Done** (#78 to #80, `components/AnalyticsView.tsx`)
- The Daily profit & loss and Running total charts have a header with a headline number.
- Bars have a glowing gradient and grow in.
- Dotted guide lines were tried and then removed to make the charts easier to read. The amber target pace line stays.

---

## 2026-12-15 — Jazzed-up cards: share card, Week and Month hero cards, target progress ring
**Why:** the customer wanted the share card and the Calendar cards to look more exciting. Done in small steps, each as its own pull request, with the customer trying each one on a phone before the next (#70 to #76).

**Done**
- **Share card** (`lib/share-card-draw.ts`, `components/ShareMonthCard.tsx`, `app/terminal.css`):
  - A "vibe" tag by the main number (PERFECT / SOLID WEEK, IN THE GREEN, COOL-DOWN, TOUGH WEEK) and a "N-DAY GREEN STREAK" badge from 3 green days in a row.
  - The running-total line now starts at 0, with a dot per day, a ring on the peak, and a small drawn rocket riding the end on an up week (a down week keeps a plain red dot).
  - Empty days show a quiet dash. The "Hide amounts" tick box is now a glowing switch.
  - Four colour themes (Neon, Cyber, Gold, Violet), remembered on the device (`localStorage` key `daybook-share-theme`). Losses stay red in every theme.
  - Intro animation when the pop-up opens: the number counts up, the line draws in, the day bars grow. Tap the preview to replay. Save and Share always give the finished card. Off for people who ask their device for less motion.
- **Calendar, Week list and Month views** (`components/PeriodHero.tsx` new, `components/CalendarView.tsx`): a minimal hero card.
  A quiet `// SOLID WEEK` label, one big green-days number (e.g. 4/5), a row of result dots (one per day for a week, one per calendar week for a month; green, red, or a dashed ring for nothing yet; today ringed) and one line with win rate and best / worst day.
  The dots show win or loss only, so nothing sensitive shows in privacy mode. (The first version had mini bars; the customer preferred the simpler dots.)
- **Week day rows:** today's row pulses gently, the best day gets a star (once 2+ days are entered), future empty days say "Upcoming".
- **Monthly target** (`components/TargetCard.tsx`): the flat bar is now a glowing progress ring that fills clockwise. Green = on track / reached, amber = behind pace, red = missed, blue = not started. A white tick marks where you should be by now (`targetPaceFraction` in `lib/target.ts`). In privacy mode it is a plain dotted circle.
- `lib/week.ts`: new `periodVibe`, shared by the share card and the Calendar hero so the wording always agrees. Tests: 7 new (330 in total). Typecheck and tests pass.

**Notes**
- No data or database changes.
- Checked with drawn pictures / static copies of the real components; not tried against a real signed-in account from here. The customer looked at each pull request's Vercel preview.
- There is only a monthly target, so the ring is on the Month view only. A weekly target would need a new setting.
- Pull requests #70 and the first one were aimed at `main` by mistake; `main` is an old branch. The real branch is `claude/friendly-wright-7vw21q`.

**Next (ideas, not started)**
- Confetti on a green week or when the target is reached.
- Story (9:16) / Square size toggle for the share card.
- A rank title ("Rookie to Legend") and the rocket on the hero cards.
- The same hero card for the Year view.

---

## 2026-12-14 — Statistics: removed the two notes under the weekday table
**Why:** the customer asked to remove the wording ("Trading results before commission..." and "Some weekdays have fewer than 8 logged days...").

**Done**
- `components/StatsView.tsx`: both notes removed, plus the now-unused `ENOUGH_DAYS` and `thin` that only controlled the second one.
  The ★ still marks the best weekday in the table. Typecheck and tests (323) pass.

**Notes**
- The Copy report card has its own separate "early hint" caution (`CopyReportView.tsx`); left as it was.

---

## 2026-12-11 — Hide cards on the Statistics page (Customise)
**Why:** follow-on from the Insights page: customers also want to hide cards on Statistics. Same approach, same saved list.

**Done**
- `lib/cards.ts`: new `STATS_CARDS` (weekday chart, weekday breakdown, best week, worst week, copy report). Ids start with `stats-`. "Best trading day" always shows.
- `components/CustomiseCards.tsx` (new): the Customise button and tick-box panel, shared by both pages, plus `useCardChoices()`. The "N hidden" count only counts cards on that page.
- `components/AnalyticsView.tsx`: now uses the shared panel (no behaviour change).
- `components/StatsView.tsx`: Customise button, and each card is only drawn if not hidden.
- `tests/cards.test.ts`: 2 more tests (323 in total). Typecheck, tests and `npm run build` pass.

**Notes**
- No database change: it reuses `pnl_settings.hidden_cards` (added in the Insights change), which now also holds `stats-` ids.
- Not tried in a real browser yet (sign-in needs a real account).

---

## 2026-12-11 — Hide cards on the Insights page (Customise)
**Why:** customers don't all want everything on the Insights page. Agreed approach: a Customise button with tick boxes, saved on the account, Net P&L always shown, the four small tiles hide individually, Insights page only for now.

**Done**
- `lib/cards.ts` (new): the list of hideable cards, plus `toggleHidden`, `isHidden` and `cleanHidden` (drops unknown or odd saved values).
- `lib/store.ts`: `Settings.hiddenCards`, loaded from and saved to `pnl_settings.hidden_cards`. Default is empty, so everyone sees everything until they choose otherwise.
- `components/AnalyticsView.tsx`: a **Customise** button (shows "Customise (N hidden)" when something is hidden) opens a panel of tick boxes. Saves straight away.
  Each card is only drawn if it is not hidden. If all four small tiles are hidden, their empty row goes too.
- `tests/cards.test.ts`: 5 new tests (321 in total). Typecheck, tests and `npm run build` pass.

**Before this goes live (important)**
- Run this once in the Supabase SQL Editor **before** deploying: `alter table public.pnl_settings add column if not exists hidden_cards text[] not null default '{}';`
  The app now asks for that column when it loads settings, so without it the app would show a load error.

**Notes**
- Not tried in a real browser yet (sign-in needs a real account).
- The Statistics page is not included yet; it could use the same approach.

---

## 2026-12-10 — £ / € switch (Settings, Currency)
**Why:** a customer asked for euros. Agreed approach: symbol only (no exchange rate), remembered on the account.

**Done**
- `lib/format.ts`: `Currency` ("GBP" | "EUR"), `money` / `moneyParts` take an optional currency (default £), plus `currencySymbol` and `isCurrency`.
- `lib/privacy.ts`: `makeFmt(hidden, currency)`; privacy mode shows the right symbol and dots.
- `lib/store.ts`: `Settings.currency`, loaded from and saved to `pnl_settings.currency`. Anything unknown falls back to £.
- `components/Privacy.tsx`: carries the currency to every screen, so every `useFmt()` caller follows it with no per-screen change.
  Falls back to £ outside the app. New `useCurrencySymbol()` for labels.
- Settings has a new **Currency** card (£ Pounds / € Euros), saved immediately. Labels that had a typed-in £ (target, capital amount,
  starting-balance and lot hints, profit-factor line, share card checkbox) now use the chosen symbol. The share card picture follows it too.
- `tests/currency.test.ts`: 9 new tests (316 in total). Typecheck, tests and `npm run build` pass.

**Before this goes live (important)**
- Run this once in the Supabase SQL Editor **before** deploying: `alter table public.pnl_settings add column if not exists currency text not null default 'GBP' check (currency in ('GBP', 'EUR'));`
  The app now asks for that column when it loads settings, so without it the app would show a load error.

**Notes**
- Not tried in a real browser yet (the sign-in needs a real account). The formatting and the settings load/save logic are covered by tests and the build.
- Existing amounts, targets and balances are NOT converted. A customer who switches should be told it is only the symbol.
- The "0.01 lots per 1,000" rule is unchanged and simply shows the chosen symbol.

---

## 2026-12-08 — Fix: Save and Share on the share cards did nothing
**Why:** testing in a browser showed the Save and Share buttons did nothing. `canvas.toBlob` returns nothing (it answers
through a callback), so `canvas.toBlob(resolve) ?? resolve(null)` resolved with "no picture" straight away.

**Done**
- `components/ShareMonthCard.tsx`: `toBlob` now waits for the callback. If the picture ever cannot be made, the pop-up says so
  instead of failing silently.
- Checked in a real browser (sample data) for both the month and week card: Save downloads a real 1080x1350 PNG and shows
  "Saved"; Share hands one PNG file to the phone's share sheet (faked in the test); cancelling the share sheet is harmless;
  where sharing is not supported, Share falls back to downloading.

**Notes**
- This is only checked with a scripted browser and a pretend share sheet. It has not been tried on a real phone's share sheet.
- There is no automated test for it yet (the repo's tests do not run a browser).

---

## 2026-12-08 — Share card for a week
**Done**
- Analytics, **Week** view now has a "Share this week's card" button, next to the existing month one.
- The week card uses the same design: one big Monday to Friday row of tall squares (day number, and the day's £ result
  inside the square, or just a ▲ / ▼ when amounts are hidden), the running-total curve, and the headline stats. The Sunday
  commission is counted in the net. Saved as `daybook-week-<Monday's date>.png`.
- `lib/share-card.ts`: `buildWeekShareCard` next to `buildShareCard` (shared builder; the model has `kind` and `label`).
- 3 new tests (288 in total). Typecheck, tests and `npm run build` pass; screenshotted at phone size with sample data.

**Notes**
- The footer of both cards now shows the app address (`SITE` in `lib/share-card-draw.ts`) and "INVITE ONLY", because people need an invite code to join. Year / All-time cards and a 9:16 story size are not done.
- No data or database changes.

---

## 2026-12-08 — Stand-out visuals: animated running total + shareable month card
**Why:** to make Daybook look clearly different from PnL Ledger, which is a plain list of flat cards with no charts,
heat colours, animation or sharing.

**Done**
- **Animated running total** (Analytics): the line draws itself left to right with a soft glow, the area under it fades in,
  and a pulsing dot marks the latest day. Both running-total charts. Switched off for people who ask their device for less motion.
- **Share card** (Analytics, Month view): a "Share <Month> card" button opens a pop-up with a 1080x1350 picture of the month
  (net result, running-total curve, heat calendar, win rate, green days, best day). **Share** uses the phone's share sheet,
  **Save** downloads a PNG. The maths is in `lib/share-card.ts` (tested), the drawing in `lib/share-card-draw.ts`,
  the button and pop-up in `components/ShareMonthCard.tsx`.
- **Privacy:** the card always starts with "Hide £ amounts" ticked: it then leads with the win rate (big) and shows only
  green / red / traded day counts (changed from a "GREEN MONTH" headline, which read as too shouty). Untick to show the £ figures.
- 7 new tests (285 in total). Typecheck, tests and `npm run build` pass. Screenshotted at phone size with sample data.

**Notes / ideas not done yet**
- The card is for the Month view only. Week / Year versions, or a "story" (9:16) size, are possible follow-ups.
- No data or database changes.

---

## 2026-12-04 — UI polish: chart numbers, month names, "Stats" renamed "Insights"
**Why:** a look at the app on a phone-sized screen (with sample data) showed the charts had no numbers, "Analytics" and
"Stats" sounded like the same thing, and September was spelt "Sept" next to three-letter months.

**Done**
- `BarChart` (in `components/AnalyticsView.tsx`) has optional `showValues`, `format`, `highlight` and `label` settings.
  With `showValues` each bar's number is written above it (below it for a loss), and a number that would not fit in a
  crowded chart is skipped. `highlight` outlines one bar. The Analytics charts do not use them, so they look the same.
- Weekday chart: the number on every bar, and the best weekday outlined to match the star in the table.
- Return-on-capital chart: the % on every bar.
- Months are always three letters ("Sep", not "Sept").
- The tab and page title are now **Insights** (was Stats). The web address is still `/statistics`, so nothing breaks.
- A little more space under the return card's title.
- 6 new tests in `tests/bar-chart.test.tsx` (278 in total). Typecheck, tests and `npm run build` pass; the pages
  were screenshotted at phone size with sample data.

**Notes / ideas not done yet**
- The Insights page is about three screens long. Idea: a Weekdays / Risk / Returns switch at the top.
- The small `// LABEL` captions and grey hint text are the dimmest text in the app; their colour contrast has not been measured.
- Not yet checked: tablet and desktop widths, and the day-entry pop-up.
- No data or database changes.

---

## 2026-12-04 — Return on capital; commission card removed from Stats
**Done**
- **Return on capital, month by month** in the "How is my copy trader doing?" section of the Stats tab: average
  month, best month, a bar chart and a table of the latest 12 months (profit and return %), worst month in the note.
  Maths in `monthlyReturns` and `returnHighlights` (`lib/copy-report.ts`).
- Without any capital entered, the card says where to add it (the "Return on your money" card on Analytics).
- **Removed the "Commission: what you keep" card** from the Stats tab, at the owner's request ("for now").
- 12 new tests (272 in total). Typecheck, tests and `npm run build` pass; both versions of the card rendered with
  sample data.

**Notes / decisions**
- A month's return = that month's profit (after the Sunday commission) / the account on the 1st of the month, plus any
  money added during the month (starting balance, own money, bonus). The account on the 1st = money in - withdrawals +
  all earlier profit, using the dates on the capital entries.
- Money taken out during a month does not shrink that month's base (so taking profit out does not flatter the %); it
  lowers the following months' starting account.
- Only months with a logged trading day are listed. A month with a bonus but no own money has no %.
- To bring the commission card back: `commissionDrag` and its tests are still in `lib/copy-report.ts`; only the card in
  `components/CopyReportView.tsx` was removed. Commission still reduces every profit figure on the page.
- No database changes. Not yet looked at on a phone with real data.

---

## 2026-12-04 — "How is my copy trader doing?" on the Stats tab
**Why:** Daybook is used to follow a copy-trading provider, so the useful questions are about the provider and the
account, not about the user's own trading habits (no trade notes or emotion tags).

**Done**
- New section at the bottom of the Stats tab, in `components/CopyReportView.tsx`, with the maths in `lib/copy-report.ts`:
  - **Maximum drawdown:** the biggest fall from a high point to a later low, after the Sunday commission, with the dates
    and (when capital is entered) as a % of the account at the peak. Also how far below the latest high you are today.
  - **Risk figures:** profit factor (total won / total lost), win and loss days, average win, average loss, longest
    winning and losing runs.
  - **Consistency:** how many weeks and months ended in profit after commission.
  - **Commission:** made by the trades, taken as commission, what you kept, and the % taken.
  - A note appears while fewer than 20 days are logged.
- 18 new tests in `tests/copy-report.test.ts` (260 in total), including a hand-worked drawdown example. Typecheck,
  tests and `npm run build` pass; the section was rendered with sample data.

**Notes / decisions**
- The running total starts at 0, so losing money from the first day counts as a drawdown from the start.
- Drawdown % = fall / (money put in + profit at the peak). It uses total money in and ignores when deposits or
  withdrawals happened, so it is an approximation. It is left blank when no capital has been entered.
- A flat day (exactly 0) is neither a win nor a loss and ends a run.
- Months are counted by the date of each entry, so a Sunday commission after a month-end falls in the next month.
- No database changes. Not yet looked at on a phone with real data.

---

## 2026-12-04 — Statistics tab: best trading day and best week
**Why:** to give Daybook something that makes it stand out: "which weekday do I trade best on?", backed by figures.

**Done**
- New **Stats** tab (bottom bar, between Analytics and Settings) and page `/statistics`.
- **Best trading day:** the Monday-to-Friday weekday with the highest *average* profit per day (average, not total,
  so a weekday you have simply logged more often does not win by count). Shows its average, total, number of days and
  win rate, plus the weakest weekday.
- **Average profit by weekday** bar chart (re-uses the Analytics bar chart, which is now exported).
- **Weekday breakdown** table: days logged, total, average and win rate for each weekday, with a star on the best.
  A note appears while any weekday has fewer than 8 logged days, because a pattern from a few days is only a hint.
- **Best week / worst week**: ranked by what you kept after the Sunday commission, shown with their date range.
- Maths lives in `lib/weekday-stats.ts` (no screen code), screen in `components/StatsView.tsx`.
- 16 new tests in `tests/weekday-stats.test.ts` (242 in total). Typecheck, tests and `npm run build` pass.

**Notes / decisions**
- Weekday figures are trading results before commission, because commission is paid once a week (on the Sunday) and
  does not belong to any single day. Weeks do subtract their commission.
- A "win" is a day with a profit above zero; a flat day (exactly 0) is not counted as a win here.
- No database changes. Checked by rendering the screen with sample data; not yet looked at on a phone with real data.

---

## 2026-11-30 — Blue brand colour
**Why:** to look different from the app Daybook was modelled on, the brand colour moves from green to blue.

**Done**
- New brand colour tokens in `app/globals.css`: `--accent` (electric blue `#3b9eff`), `--accent-rgb`, `--accent-dark`,
  `--on-accent` (dark text on blue). Buttons, tab bar, segmented switches, links, headings, glow, grid
  background, corner brackets, today highlight, progress bars, the account value strip and the privacy / hide
  buttons now use them. `app/terminal.css` sets the matching blue-tinted greys (text, muted, lines, cards).
- **Green is kept for profit and red for loss**: win rows, win cells, win bubbles, the green profit numbers
  and glow, charts, the +/- button, the "within your rule" lot flag and the target-hit celebration are unchanged.
- Logo (`public/logo-mark.png`), browser tab icon (`app/icon.png`) and phone icon (`app/apple-icon.png`)
  recoloured from green to blue (same artwork; the bear keeps its dark teal). Browser theme colour updated.
- Checked in a real browser at phone size with fake data: calendar (week, month, bubbles), analytics, entry pop-up.

**Notes / decisions (owner chose these)**
- Wins stay green, bright electric blue (not royal blue), logo recoloured.
- To try another blue later, change the four `--accent*` values in `app/globals.css`; the screens follow.
- The target-hit celebration is still green (it marks a profit milestone). No data or database changes.

---

## 2026-11-30 — Closing balance in the CSV download
**Done**
- The CSV download now has a fifth column, `closing_balance`, filled in for trading days entered as a
  closing balance and blank for everything else (other days, commissions, capital rows). The first four
  columns are unchanged, so an older spreadsheet that reads them still works.
- `buildCsv` takes the balances as an optional last argument; the Settings download button passes them in.
- 1 new export test (225 tests in total); README updated.

**Notes**
- No database changes. This closes the "CSV export does not include it yet" note in the entry below.

---

## 2026-11-30 — Enter a day as a closing balance
**Why:** the new broker has no daily profit and loss figure, only the account balance.

**Done**
- Day pop-up has a **Profit / loss | Closing balance** switch. In balance mode you type the broker's balance
  and the day's profit or loss is worked out and shown before saving: closing balance - balance at the end of the
  day before - money put in that day + money taken out that day. The choice is remembered on the device; a day
  saved from a balance reopens as a balance, a day typed as profit reopens as profit.
- First balance ever (no capital entered yet): the figure becomes the **starting balance** (a `start` row in
  `pnl_capital`) and no profit or loss is recorded for that day.
- Skipped trading days: the next balance covers them, and the box says "covers N days". Editing an earlier day
  warns that later days were worked out from the old figure (they are not recalculated).
- Sunday commission pop-up also has **Closing balance**: type the balance after the commission and the commission
  is worked out (Friday's balance less Sunday's), with its % of the week's profit next to the usual 30% figure.
  A balance higher than Friday's is refused (it cannot be commission). The 30% suggestion is unchanged.
- New `lib/balance.ts` (all the maths and the pop-up messages) with 27 tests in `tests/balance.test.ts`
  (deposits, withdrawals, commission, skipped days, first balance, pence rounding). 224 tests in total.
- `useTrades` loads and saves the typed balance; `DataProvider` shares it as `balances`.

**Database change (live, applied 2026-11-30)**
- `pnl_entries.closing_balance numeric` (nullable, must be 0 or more). Existing rows are untouched (16 rows, all
  empty in the new column). `supabase/schema.sql` updated.

**Decisions (owner chose these)**
- "Balance" means the broker's closing balance (not equity). Keep the 30% commission. Start from the balance
  Daybook already shows, or the typed balance if there is none. Accounts stay merged.

**Notes**
- Profit or loss is worked out once, when you save. `closing_balance` is kept for reference and is not used in
  any total. The CSV export does not include it yet.
- Checked in a real browser with a faked login and faked database replies (no real data touched).

---

## 2026-11-24 — Account value on every screen
**Done**
- A slim **Account value** strip under the logo on every signed-in screen (Calendar, Analytics,
  Settings): the total the account is worth now = own money + bonus + profit after commission -
  withdrawals. It is the same number as "Account balance" on the Return card and the balance the lot
  size uses. Masked by privacy mode ("£•••••"); waits for the real numbers before showing, so it never
  flashes a wrong total. With no capital entered it shows a small link to Analytics instead of a number.
- One shared calculation `accountBalance()` in `lib/capital.ts`, now used by the strip, the lot size
  card and the entry-box lot hint (so they can never disagree). `components/AccountView.tsx` (display)
  and `components/AccountStrip.tsx` (data).
- 197 tests (7 new): balance maths incl. negative totals, the strip text, and that it starts masked.

**Separate pull request, same day**
- GMC Tracker removed from `main` (PR #46; owner confirmed). The old `gmc_requests` data in Supabase
  was left untouched at the owner's choice.

**Notes**
- No database changes.

## 2026-11-24 — Privacy mode, target celebration, lot size tracker
**Done**
- **Privacy mode:** a button at the top right of every signed-in screen. When on, every £ amount and
  % return in the app is shown as dots (Calendar, bubbles, month grid, year, Analytics, target and
  capital cards, the chart's target label, bubble aria-labels). The target card's % and progress bar
  are masked too. Remembered on the device; starts masked until the saved choice is read, so numbers
  never flash up. All formatting goes through `lib/privacy.ts` (`makeFmt`) and `useFmt()` in
  `components/Privacy.tsx`; screens that used `money()` / `signed()` / `pctText()` now use `useFmt()`.
  The Return card is also hidden by privacy mode (it keeps its own Hide button for when privacy is off).
- **Target celebration:** the first time this month's profit (after commission) reaches the monthly
  target, glowing bubbles float up and a "TARGET HIT" banner appears (no amounts shown). Once per
  month per device (`daybook-celebrated-YYYY-MM` in the browser), fades after 9s, Escape or "Nice"
  closes it, banner only for people who reduce motion. `components/TargetCelebration.tsx`.
- **Lot size tracker:** rule is 0.01 lots per £1,000, whole steps only (`lib/lots.ts`). New card on
  Analytics under Return on your money: recommended lot for the balance, progress bar to the next
  £1,000 step, a countdown ("about 28 trading days at £25.51 a day, around Fri 25 Dec") and the last
  lot traded, flagged amber if it is above what the balance supports. The day entry box also says
  what the balance supports. Hidden by privacy mode.
- 190 tests (was 161): privacy masking, celebration rules, lot rules and card text.

**Decisions (owner chose these)**
- Balance = everything in the account: own money + bonus + profit - withdrawals (the Return card's
  "Account balance"). Average = the last 20 logged trading days, after the commission paid inside that
  window. Whole steps only (£2,999.99 is still 0.02).

**Notes**
- Privacy mode hides amounts and %, not shapes: charts, bubble sizes, win/loss colours and lot sizes on
  the calendar stay visible. Settings inputs and the entry box show real numbers when you open them.
- The countdown counts Monday to Friday only (no bank holidays) and assumes you trade every trading day
  at your recent average; it is an estimate. The current week's commission is not yet in the average.
- No database changes in this entry.

## 2026-11-23 — Hide option for "Return on your money" + progress log tidy
**Done**
- The **Return on your money** card on Analytics has a **Hide / Show** button, for screen
  sharing. When hidden, the figures are not on the page at all (no % return, profit, balance,
  bonus %, history list or add form), only "••••" and a note. The choice is remembered on the
  device; until it has been read the card starts hidden, so a screen share never flashes the
  numbers. Display split out to `components/CapitalView.tsx` (the wrapper stays in
  `CapitalCard.tsx`); `vitest.config.ts` added so component tests can use the `@/` imports.
- Moved this session's progress entries from the bottom of this file to the top (newest first,
  as the header says); they had been appended below the oldest entry by mistake.

**Notes / decisions**
- Only this card is hidden. Other cards (Net P&L, monthly target) still show profit amounts.
  A single "privacy mode" for the whole app is a possible next step.

## 2026-11-19 — Bubbles on the Week view
**Done**
- The Calendar **Week** view now has a `List | Bubbles` switch (remembered separately from the
  Month choice). Bubbles show the five days plus Sunday's commission, larger than on the
  Month view (`unitPx` 72). A day with nothing entered is a faint dashed "ghost" bubble with a
  + (tap to add a trade); the commission is amber (a dashed ghost until entered, tap to open
  the commission box). Wins green, losses red, size follows the £ amount, as on Month.
- `BubbleView` now takes `items` (`value: null` = ghost, `kind: "day" | "commission"`) plus
  `unitPx`, `labelMinPx`, `hint`, `emptyText`; Month usage updated to match.
- 1 new bubble-layout test for a week-shaped input (157 tests total).

**Notes / decisions**
- Ghost bubbles use the smallest size so a quiet day never competes with a real result.

## 2026-11-19 — New "Terminal" look + daily Bubbles view
**Done**
- Owner chose the "Terminal" direction (after comparing Aurora, Terminal and a light Ledger
  style as prototypes). It is now the app's look, in `app/terminal.css` (loaded after
  `globals.css`): JetBrains Mono type, grid-paper background, neon green/red glow, corner
  brackets on cards, `// LABELS`, blinking cursor on the name, glowing tab bar.
  Added `@fontsource-variable/jetbrains-mono`. Privacy/terms pages stay in the Inter font.
- **Bubbles view:** on the Calendar **Month** view a "Grid | Bubbles" switch (choice remembered
  in the browser). One floating neon-glass bubble per traded day: green = win, red = loss,
  size follows the £ amount (area grows with the amount, with a minimum so small days stay
  readable), today has a dashed ring, tapping a bubble opens that day's entry box.
  Gentle floating motion, switched off for people who ask their device for reduced motion.
- Packing in `lib/bubbles.ts` (no overlaps, compact round cloud, deterministic) with
  12 new tests (156 total). Component: `components/BubbleView.tsx`.

**Notes / decisions**
- Screenshots were taken with a faked signed-in session and a dead database address, so no
  real data was touched.
- Bubbles show trading days only; Sunday commission is not a bubble (the totals include it).
- Possible next: count-up numbers on the totals, a celebration when the target is reached,
  a light theme switch (the Ledger prototype is in git history of PR #42).

## 2026-11-19 — Target pace line on the Running Total graph
**Done**
- On Analytics, in the **Month** view with a monthly target set, the Running Total graph
  now spans the whole month's trading days and shows a dashed amber "pace" line rising
  steadily from £0 to the target at month end (labelled "Target £X"). The green/red line
  being above the dashed line means you are ahead of pace.
- Other views (Week / Year / All) and months with no target set use the original graph,
  unchanged.
- New `pacePoints` in `lib/target.ts` places each day by trading-day position (weekend
  commission shares the Friday's position); 6 new tests (144 total).

**Notes / decisions**
- The old graph spaced logged days evenly; the new one is by calendar trading day so the
  pace line is meaningful. A single logged day now draws from the left edge.
- Pace is a straight line over Mon-Fri days; bank holidays are not removed.

## 2026-11-19 — New Daybook logo (bull and bear)
**Done**
- Replaced the logo with the new bull-and-bear / candlesticks / open-book design:
  browser-tab icon (`app/icon.png`), iPhone home-screen icon (`app/apple-icon.png`)
  and the see-through emblem used in the header and on the sign-in screen
  (`public/logo-mark.png`). The emblem is cut from the supplied picture without its
  "Daybook" lettering; the name is still shown as text next to it.
- Emblem made larger (header 36px -> 52px, sign-in 96px -> 150px) because the new
  artwork has more detail.
- Tests (138), typecheck and build pass.

**Notes / decisions**
- To change the logo again, replace those three image files (keep the same names).

## 2026-11-17 — Monthly profit target + return on your money
**Done**
- **Monthly profit target:** new setting on the Settings page (empty = no target), saved in
  the new nullable column `pnl_settings.monthly_target`. A `TargetCard` on the Calendar and
  Analytics **Month** views shows "£X of £Y", a progress bar, the % done, trading days left
  (Mon-Fri, counting today until it is logged), the amount needed per remaining day, and
  On track / Behind pace. Finished months show "Target reached" or "Missed by £X".
- **Return on your money:** new `CapitalCard` on Analytics with an **Add capital** button.
  Entry types: starting balance, own money added, bonus, withdrawal (amount, date, optional
  note), with a History list and Remove. Shows the all-time % up on your own money, the %
  counting the bonus too, and the account balance. Saved in the new table `pnl_capital`.
- Maths in `lib/target.ts` and `lib/capital.ts`; 23 new tests (138 total).
- "Download my data" now includes the capital rows; privacy page wording updated to list
  the target and capital entries.

**Needs doing in the database (before the app code goes live)**
- Run the two statements in `supabase/schema.sql` (the `pnl_capital` table with its
  row-level-security policies, and `alter table public.pnl_settings add column if not exists
  monthly_target ...`). Live project: `gmc-tracker` (it also still holds the old
  `gmc_requests` table with 283 rows - do not drop that). Until then the app cannot load.

**Notes / decisions**
- % = profit after commission (all-time) / money put in (start + own money added).
  Withdrawals do NOT shrink that base, so taking profit out does not flatter the %; they
  only reduce the balance. Balance = money in + bonus + profit - withdrawals.
- Target is monthly, counted in trading days; bank holidays are not taken off.

**Ideas for later**
- Daily loss limit warning; win rate / average win vs loss; notes on each day; target line
  on the Running Total graph; streak badges; monthly summary to share; target as a % of capital.

## 2026-11-17 — Daybook logo and header
**Done**
- Added the new Daybook logo: browser-tab icon (`app/icon.png`), iPhone
  home-screen icon (`app/apple-icon.png`), and a see-through emblem
  (`public/logo-mark.png`).
- New `components/BrandHeader.tsx`: logo + "Daybook" name at the top of every
  signed-in screen (Calendar, Analytics, Settings), on phone and PC.
- Sign-in screen now shows the new logo instead of the drawn one; removed the
  unused `components/Logo.tsx` and the old `app/icon.svg`.
- Tests (115) pass, typecheck and build pass.

**In progress / next**
- Optional: swap the full logo (with lettering) into the Settings "About" card.

**Notes / decisions**
- Header is slim and centred to match the 480px app column.

## 2026-11-15 — Phase 2C: privacy policy, terms and the agreement
**Done**
- New public pages `/privacy` and `/terms` (readable without signing in), in plain English, written from what the app really does. The app screens moved into a route group so only they sit behind sign-in; web addresses are unchanged.
- Joining needs a ticked box agreeing to the Terms and Privacy policy and acknowledging "record-keeping tool, not financial advice". Both links open in a new tab so nothing typed is lost.
- The sign-up function records which version of the legal pages was agreed to, and when, on the account. (Code and tests are in this change; it is deployed to Supabase right after this is merged, because the current live join screen has no box.)
- Sign-in screens show the not-financial-advice notice and links; Settings has an About card with the notice, links, the contact email and the date of the legal pages.
- 102 automated tests; every earlier browser check and accessibility scan still passes; the new pages have 0 accessibility issues.

**Statements in the drafts the owner must be able to stand behind (please confirm or edit in `app/(legal)/`)**
1. Based in the UK: UK data-protection law, the ICO as the regulator, and English law in the Terms.
2. "I will only look at your records if I need to fix a problem, or if the law requires it."
3. Replying to data requests within one month.
4. Giving notice before stopping Daybook "where I can", and never charging without clear agreement first.
5. Data stored in Supabase's London region (checked: the project is in eu-west-2). Hosting by Vercel.
6. Backups: the drafts say copies in backups are removed when they expire under the provider's schedule. Check what the Supabase plan actually keeps (Phase 2D).
7. Password-reset emails go through the login system's email service (to be updated when a custom email sender is set up in Phase 2D).
8. 18 or over.
9. The contact email is shown publicly on both pages. A separate address for Daybook would keep the personal inbox private.
10. Whether the UK data protection fee to the ICO applies (it can apply even to a side project that handles other people's personal data). Worth a quick check on ico.org.uk.

**Notes / decisions**
- No cookie banner is needed at present: the only thing stored on the device is the sign-in session, which is strictly necessary, and there are no analytics or advertising trackers. Revisit if either is ever added.
- Existing account (the owner's) has no agreement record; it only applies to people who join through the new screen.

**Next**
- Phase 2D: email sender, domain, hosting plans, backups, error monitoring.

## 2026-11-15 — Phase 2B: delete my account
**Done**
- Settings has **Delete my account** (hidden behind a button, with a plain warning and a tip to download your data first). The final button stays off until the password is entered and DELETE is typed.
- Edge Function `delete-account` (deployed, Verify JWT off because it checks the login itself). It finds the real signed-in person from their token, re-checks their password, refuses if they are the only admin, and only then deletes. The account deleted is always the verified person's; no account id is sent or trusted. 18 tests (deliberately broken four ways: deleting whoever the request names, skipping the password, ignoring the only-admin rule, accepting any token; all caught).
- Proven against the live database, with a throwaway user inside a test that aborts itself: deleting a login removes all their trades, commissions, settings and admin row; a used invite code stays on record but no longer points at them; everyone else's data is untouched.
- After deleting, the person lands on the sign-in screen with "Your account and all your data have been deleted." and nothing is kept on the phone.
- Small fix: the download button now says "1 entry", not "1 entries".
- 99 automated tests. All earlier browser checks and accessibility scans still pass.

**Notes / decisions**
- The only admin has to make someone else an admin first. Today that is done in the Supabase SQL Editor (see the note above `app_admins` in `supabase/schema.sql`); an in-app way to share admin rights could come later.
- Data about a deleted person is not kept anywhere in the app (the invite code row keeps only the code and dates).
- Not tested live end to end from the build machine (it can't reach Supabase's web address); the first real deletion of a test account is the live confirmation.

**Next**
- Phase 2C: privacy policy, terms and the "not financial advice" notice (needs the owner's name/contact details). Phase 2D: email sender, domain, hosting plans, backups, error monitoring.

## 2026-11-15 — Phase 2A: invite-only sign-up, forgot password
**Done**
- Sign-in screen is now four screens: Sign in, **Join with an invite code**, **Forgot password**, and **Choose a new password** (for the reset-email link). The old open "Create account" button is gone.
- Invite codes: new tables `app_admins`, `invites`, `invite_attempts` and function `create_invite()` (admin-only, checked by database rules; 15 security checks run directly against the database).
- Sign-up Edge Function `signup-with-invite` (deployed, Verify JWT off): checks the code, creates the account, gives the code back if anything fails, and slows down guessing (30 bad codes / 10 minutes). Its rules (`handler.ts`) have 21 tests.
- Owner screen in Settings ("Invite someone"): create a code with a note and expiry, copy a ready-made message, see waiting / used / expired / cancelled, cancel a waiting code. Only admins see it.
- 81 automated tests; the new screens pass the automated accessibility scan.

**Needs the owner (cannot be done from code)**
- Switch OFF "Allow new users to sign up" in Supabase, otherwise the invite gate can be skipped by calling the sign-up service directly.
- Email: Supabase's built-in sender only emails the project team. For password-reset emails to reach members, set up a custom email sender (SMTP) and ideally a domain.
- Turn on leaked-password protection (Supabase, Authentication; needs a paid plan).

**Notes / decisions**
- Accounts made with a code are marked email-confirmed without sending an email (the code is the gate), so the typed email is not verified. The join screen asks for the email twice because the password reset goes there.
- Not tested live end to end from the build machine (it can't reach Supabase's web address). The function's rules and the database rules are tested; the first real join is the live confirmation.

**Next**
- Phase 2B: delete-my-account. Phase 2C: privacy policy, terms and the "not financial advice" notice (needs the owner's name/contact details). Phase 2D: email sender, domain, hosting plans, backups, error monitoring.

## 2026-11-15 — Phase 1: safer, in pounds, accessible, tested
Result of a full review of the app (see the review notes in the pull request). Plan from here: Phase 2 = ready for other users, Phase 3 = installable app + trader tools (win rate, drawdown, goals, balance), Phase 4 = community side + journal.

**Done**
- Money is now in pounds (£) everywhere, through one formatter (`lib/format.ts`) so a per-user currency can be added later.
- Data-overwrite bug fixed: the app now waits for your data before showing any day to tap. Before, on a slow connection you could tap a day, see an empty box and overwrite the real number. If loading fails you get "Couldn't load your data" and Try again, and nothing can be edited.
- Data is loaded once and shared (`DataProvider`), so switching tabs is instant (no flash of £0.00).
- A failed save now puts back only that one day, instead of rolling everything back.
- Clear has a 6-second Undo (restores the amount, lot size and commission).
- Accessibility: page landmarks and headings, labelled boxes, readable text on coloured days, the entry pop-up is a real dialog (Escape closes it, Tab stays inside, focus returns), spoken names built from the visible text, current tab announced, visible keyboard focus. The automated scan found 0 issues on every screen.
- Settings: "Download my data" gives a CSV of all trades, lot sizes and commissions.
- 50 automated tests for the week, commission, totals, money and export maths (`npm test`), plus `npm run typecheck`, and a GitHub Actions check on every pull request (`.github/workflows/ci.yml`).
- The database design is now saved in the repo (`supabase/schema.sql`) and the README is rewritten.

**Notes / decisions**
- Loading is all-or-nothing: if any of trades, commissions or settings fail to load, editing is blocked until Try again works.
- Not done on purpose (needs the owner): tidying the old `main` branch and stale branches, switching sign-ups to invite-only (Phase 2).

**Next**
- Phase 2 (ready for other users): invite-only sign-up, email confirmation and password reset with a proper email sender, privacy policy and terms, delete-my-account, domain, hosting plans and backups.

## 2026-11-13 — Monday-to-Friday week, commission on its own Sunday row
**Done**
- Weeks are now Monday to Friday (Calendar, Analytics, month grid). The app opens on this week; at the weekend that is the week that just ended.
- The week's commission is paid on the Sunday right after its Friday. The Week view has a Sunday row under Friday: tap it to enter the commission, pre-filled with 30% of that Mon-Fri week's profit (editable, empty = none). The month view shows it as an orange strip under its week.
- A week's total includes its Sunday's commission, so it is real profit after commission. Month/year/all totals count commission in the month it was paid.
- Data move (done in the database): the five trades entered on Sun 8 - Thu 12 Nov were moved one day later to Mon 9 - Fri 13 Nov, as requested.
- Locked down the old `gmc_requests` table (removed its open policy; no data deleted).

**Notes / decisions**
- Losing weeks: the app suggests no commission, but you can type one in. Still to be confirmed against the broker.
- Sunday trades are no longer possible (no Sunday square).

**Next**
- Win-rate ring and drawdown chart.

## 2026-11-13 — Sunday commission and daily lot size
**Done**
- Sunday entry box now has a Broker commission field. It is filled in with 30% of the previous week's profit (nothing if the week was a loss) and can be edited or emptied. Saved in new table `pnl_commissions`.
- Totals (Calendar and Analytics net / running total) are now AFTER commission. A line under the total shows the commission and the trades-only figure. A Sunday with commission shows an orange dot in the month view.
- Every day's entry box asks for the lot size (0.01, 0.02 ... quick-pick buttons or typed). It starts from the last lot used, is saved with the trade (`pnl_entries.lot_size`), and shows on the day's trade. Display only, never used in any sums.
- Settings has the commission % (default 30), saved in new table `pnl_settings`.
- Database changes were applied to Supabase: new tables `pnl_commissions` and `pnl_settings` (row-level security, own rows only) and a nullable `lot_size` column on `pnl_entries`. Older entries simply have no lot.

**Notes / decisions**
- "Last week" for the commission means the 5 trading days (Sun-Thu) before that Sunday.
- The old `gmc_requests` table from the previous app is still in the same Supabase project and is open to anyone with the public key. Not touched here.

**Next**
- Win-rate ring and drawdown chart.

## 2026-11-12 — Renamed to Daybook
**Done**
- App name is now Daybook: sign-in screen, browser tab title, README and package name.

**Still manual (needs a computer)**
- Vercel: Project → Settings → General → Project Name → `daybook`.
- GitHub: repo → Settings → General → Repository name → `daybook`.

**Next**
- Win-rate ring and drawdown chart.

## 2026-11-12 — +/- button for losses
**Done**
- Entry box now has a +/- button next to the amount, because the phone number keypad has no minus key.
- Green + for a profit, red − for a loss; the number turns red too. The keypad stays open when you tap it.
- Save is blocked (with a hint) if the box holds something that isn't a number, e.g. just "-". Before, that silently cleared the day.

**Next**
- Win-rate ring and drawdown chart.
- Rename the app to Daybook (Vercel project, GitHub repo, app title).

## 2026-11-12 — Analytics tab (first version)
**Done**
- Analytics tab now has a Week / Month / Year / All switch with arrows, like the Calendar.
- Net P&L card plus tiles: best day, worst day, average day, current streak.
- Daily profit & loss bar chart (green = profit, red = loss). Year / All show one bar per month.
- Running-total curve (how far up or down you are overall) for the chosen period.
- Charts are plain SVG, so no new packages. Maths lives in `lib/analytics.ts`.

**Next**
- Win-rate ring and drawdown chart.
- Number keypad on phones has no minus key, so losses are hard to type. Add a +/- toggle.
- Rename the app to Daybook (Vercel project, GitHub repo, app title).

## 2026-11-12 — New project: PnL Tracker (calendar)
**Done**
- Wiped the old GMC Tracker project and started a fresh git history.
- Next.js (TypeScript) app with a dark theme and bottom tabs: Calendar, Analytics, Settings.
- Calendar with Week / Month / Year / All views. Weeks run Sun–Thu (Sunday night trades count on Sunday; no Fri/Sat).
- Tap a day to enter profit/loss. Wins show green, losses red.
- Data saved in Supabase (table `pnl_entries`) behind a login; row-level security limits each user to their own rows.

**Next**
- Supabase database + login (so data is saved online).
- Analytics tab: profit/loss donut, Net PnL, drawdown chart.
- Accounts switcher and monthly/yearly goals.
- Make it installable on a phone home screen.
