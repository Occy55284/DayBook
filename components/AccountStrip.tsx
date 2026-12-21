"use client";
import { useMemo } from "react";
import { accountBalance, combinedBalance } from "@/lib/capital";
import type { AccountSnapshot } from "@/lib/capital";
import { accountList } from "@/lib/accounts";
import { useEveryAccount } from "@/lib/store";
import AccountView from "./AccountView";
import AllAccountsView from "./AllAccountsView";
import { useData } from "./DataProvider";

// What the account on screen is worth right now: own money + bonus + profit after commission - withdrawals.
// With more than one account, a second strip adds all of them together.
export default function AccountStrip() {
  const { account, accounts, trades, commissions, capital, settings, ready, failed } = useData();
  const every = useEveryAccount(account);

  // Every account from the database, except the one on screen, which uses the live numbers
  // so the total moves the moment you save a trade.
  const all = useMemo(() => {
    const snaps: Record<string, AccountSnapshot> = {};
    for (const name of accountList(accounts)) {
      snaps[name] = every.byAccount[name] ?? { currency: settings.currency, capital: [], trades: {}, commissions: {} };
    }
    snaps[account] = { currency: settings.currency, capital, trades, commissions };
    return snaps;
  }, [accounts, account, every.byAccount, settings.currency, capital, trades, commissions]);
  const combined = useMemo(() => combinedBalance(all), [all]);

  if (!ready || failed) return null; // wait for the real numbers rather than flash a wrong total
  const showAll = accounts.length > 1 && every.ready && !every.failed; // only once the other accounts have loaded
  return (
    <>
      <AccountView balance={accountBalance(capital, trades, commissions)} />
      {showAll && <AllAccountsView combined={combined} accounts={all} />}
    </>
  );
}
