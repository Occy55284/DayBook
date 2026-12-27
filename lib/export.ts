import { DEFAULT_ACCOUNT } from "./accounts";
import type { Balances, CapitalEntry, Commissions, Lots, Notes, Trades } from "./store";

// A typed note can hold commas, quotes or line breaks, so it is quoted. A note starting with = + - or @ gets a
// leading apostrophe, so a spreadsheet shows it as text and never runs it as a formula.
const csvText = (s: string) => (s ? `"${(/^[=+\-@\t\r]/.test(s) ? "'" + s : s).replace(/"/g, '""')}"` : "");

// Everything you've entered, as a CSV you can open in Excel or Google Sheets.
// One row per trading day ("trade"), one per Sunday commission ("commission"), and one per
// capital entry ("start", "deposit", "bonus" or "withdrawal"), oldest first.
// closing_balance is filled in only for trading days you entered as a closing balance; it is blank otherwise.
export function buildCsv(
  trades: Trades, lots: Lots, commissions: Commissions, capital: CapitalEntry[] = [], balances: Balances = {}, notes: Notes = {}
): string {
  type Row = { date: string; type: string; amount: number; lot: number | undefined; balance: number | undefined; note?: string };
  const rows: Row[] = [];
  for (const [date, amount] of Object.entries(trades)) rows.push({ date, type: "trade", amount, lot: lots[date], balance: balances[date], note: notes[date] });
  for (const [date, amount] of Object.entries(commissions)) rows.push({ date, type: "commission", amount, lot: undefined, balance: undefined });
  for (const c of capital) rows.push({ date: c.date, type: c.kind, amount: c.amount, lot: undefined, balance: undefined });

  // Same date: trade first, then commission, then capital.
  const order = (t: string) => (t === "trade" ? 0 : t === "commission" ? 1 : 2);
  rows.sort((a, b) => a.date.localeCompare(b.date) || order(a.type) - order(b.type));

  const lines = ["date,type,amount,lot_size,closing_balance,note"];
  for (const r of rows) lines.push(`${r.date},${r.type},${r.amount},${r.lot ?? ""},${r.balance ?? ""},${csvText(r.note ?? "")}`);
  return lines.join("\n") + "\n";
}

// The file name carries the account's name (for any account other than Main Account) so two backups can't be mixed up.
export const exportFilename = (today: Date, account: string = DEFAULT_ACCOUNT): string => {
  const p = (n: number) => String(n).padStart(2, "0");
  const slug = account === DEFAULT_ACCOUNT ? "" : "-" + account.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
  return `daybook-export${slug}-${today.getFullYear()}-${p(today.getMonth() + 1)}-${p(today.getDate())}.csv`;
};
