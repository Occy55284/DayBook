// How money is shown. Everything in the app goes through here, so the currency is a one-place change.
// Only the symbol changes between currencies: the numbers are never converted (a customer with a euro
// account types euros and wants to see €, not a recalculated figure).
export type Currency = "GBP" | "EUR";
export const CURRENCIES: readonly Currency[] = ["GBP", "EUR"];
export const DEFAULT_CURRENCY: Currency = "GBP";
export const isCurrency = (v: unknown): v is Currency => v === "GBP" || v === "EUR";

// Both use the British number style (1,234.50) so the digits look the same whichever symbol is chosen.
const LOCALE = "en-GB";

const makeFormat = (currency: Currency) =>
  new Intl.NumberFormat(LOCALE, { style: "currency", currency, minimumFractionDigits: 2, maximumFractionDigits: 2 });
const formats: Record<Currency, Intl.NumberFormat> = { GBP: makeFormat("GBP"), EUR: makeFormat("EUR") };

// "£" or "€", for labels and hints ("Amount (£)").
export const currencySymbol = (currency: Currency = DEFAULT_CURRENCY): string => moneyParts(0, currency).symbol;

// 1234.5 -> "£1,234.50", -12.5 -> "-£12.50", or "€1,234.50" for euros.
// Tiny amounts that round to nothing show as £0.00 (never "-£0.00").
export const money = (n: number, currency: Currency = DEFAULT_CURRENCY): string =>
  formats[currency].format(Math.abs(n) < 0.005 ? 0 : n);

// For tight spaces (month cells): "+41.10" or "-12.50", no currency symbol.
export const signed = (n: number): string => `${n < 0 ? "-" : "+"}${Math.abs(n).toFixed(2)}`;

// The same amount split into pieces, so the big totals can show the pence smaller and lighter:
// 1234.5 -> { sign: "", symbol: "£", whole: "1,234", pence: ".50" }.
export type MoneyParts = { sign: string; symbol: string; whole: string; pence: string };
export function moneyParts(n: number, currency: Currency = DEFAULT_CURRENCY): MoneyParts {
  const v = Math.abs(n) < 0.005 ? 0 : n;
  const out: MoneyParts = { sign: "", symbol: "", whole: "", pence: "" };
  for (const p of formats[currency].formatToParts(v)) {
    if (p.type === "minusSign") out.sign += p.value;
    else if (p.type === "currency") out.symbol += p.value;
    else if (p.type === "integer" || p.type === "group") out.whole += p.value;
    else if (p.type === "decimal" || p.type === "fraction") out.pence += p.value;
  }
  return out;
}

