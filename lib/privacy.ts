import { CURRENCIES, DEFAULT_CURRENCY, money, moneyParts, signed } from "./format";
import type { Currency, MoneyParts } from "./format";
import { pctText } from "./capital";

// Privacy mode: when you share your screen, every money amount and % return turns into dots.
// The screens ask for their numbers through this, so one switch covers all of them.
export type Fmt = {
  money: (n: number) => string;          // "£1,234.50" (or "€1,234.50")
  moneyCompact: (n: number) => string;   // "£1,000" for whole amounts, otherwise like money()
  signed: (n: number) => string;         // "+41.10"
  pct: (n: number) => string;            // "+46.6%"
  plainPct: (n: number) => string;       // "30%" (how far you are towards a goal)
  parts: (n: number) => MoneyParts;      // the big totals (pence shown smaller)
};

const DOTS = "•••••";

// One set of formatters per currency, built once. The symbol (£ or €) is the only thing that differs.
const build = (currency: Currency): { shown: Fmt; hidden: Fmt } => {
  const symbol = moneyParts(0, currency).symbol;
  const shown: Fmt = {
    // The invisible U+2060 after a minus stops a line breaking between "-" and the amount.
    money: (n) => money(n, currency).replace(/^-/, "-\u2060"),
    moneyCompact: (n) => (Number.isInteger(n) ? `${symbol}${n.toLocaleString("en-GB")}` : money(n, currency)),
    signed,
    pct: pctText,
    plainPct: (n) => `${Math.round(n)}%`,
    parts: (n) => moneyParts(n, currency),
  };
  const hidden: Fmt = {
    money: () => `${symbol}${DOTS}`,
    moneyCompact: () => `${symbol}${DOTS}`,
    signed: (n) => `${n < 0 ? "-" : "+"}•••`, // the sign stays: a win or a loss is already shown by its colour
    pct: () => "••••",
    plainPct: () => "••%",
    parts: () => ({ sign: "", symbol, whole: DOTS, pence: "" }),
  };
  return { shown, hidden };
};
const byCurrency = Object.fromEntries(CURRENCIES.map((c) => [c, build(c)])) as Record<Currency, ReturnType<typeof build>>;

export const makeFmt = (hidden: boolean, currency: Currency = DEFAULT_CURRENCY): Fmt =>
  hidden ? byCurrency[currency].hidden : byCurrency[currency].shown;
