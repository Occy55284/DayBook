// Several trading accounts under one login (the broker asked for copy trading to be split).
// Each account keeps its own trades, commission, settings and money in/out: every database row
// already carries an `account` name, and the app only ever loads one account at a time.
//
// An account exists once it has a settings row (table: pnl_settings), so there is no extra table.
// "Main Account" is the original one and always exists, even before it has a settings row.

export const DEFAULT_ACCOUNT = "Main Account";
export const MAX_ACCOUNT_NAME = 30;
export const MAX_ACCOUNTS = 10;
const STORAGE_KEY = "daybook-account";

// Main Account first, then the rest in the order given (no blanks, no repeats).
export function accountList(names: string[]): string[] {
  const rest: string[] = [];
  for (const n of names) {
    if (n !== DEFAULT_ACCOUNT && n.trim() !== "" && !rest.includes(n)) rest.push(n);
  }
  return [DEFAULT_ACCOUNT, ...rest];
}

// Checks a new account name. Returns { name } (tidied up) or { error } to show the customer.
export function checkNewAccountName(raw: string, existing: string[]): { name: string } | { error: string } {
  const name = raw.trim().replace(/\s+/g, " ");
  if (name === "") return { error: "Type a name for the account, e.g. Account 2." };
  if (name.length > MAX_ACCOUNT_NAME) return { error: `Keep the name to ${MAX_ACCOUNT_NAME} characters or fewer.` };
  if (existing.some((e) => e.toLowerCase() === name.toLowerCase())) return { error: "You already have an account with that name." };
  if (existing.length >= MAX_ACCOUNTS) return { error: `You can have up to ${MAX_ACCOUNTS} accounts.` };
  return { name };
}

// Which account to show: the one remembered on this device if it still exists, otherwise Main Account.
export function pickAccount(saved: string | null, accounts: string[]): string {
  return saved !== null && accounts.includes(saved) ? saved : DEFAULT_ACCOUNT;
}

export function loadSavedAccount(): string | null {
  try { return localStorage.getItem(STORAGE_KEY); } catch { return null; } // storage blocked: use Main Account
}

export function saveAccount(name: string) {
  try { localStorage.setItem(STORAGE_KEY, name); } catch { /* not remembered, still works */ }
}
