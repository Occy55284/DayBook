"use client";
import { accountBalance } from "@/lib/capital";
import type { AccountSnapshot, CombinedBalance } from "@/lib/capital";
import { makeFmt } from "@/lib/privacy";
import { DEFAULT_CURRENCY } from "@/lib/format";
import { usePrivacy } from "./Privacy";

// All your trading accounts added together, with each account's own value underneath.
// In privacy mode the amounts are dots. Amounts are never converted between £ and €, so when the
// accounts use different symbols this says so instead of showing a total that would be wrong.
export default function AllAccountsView({ combined, accounts }: { combined: CombinedBalance; accounts: Record<string, AccountSnapshot> }) {
  const { hidden } = usePrivacy();

  if (combined.mixedCurrency) {
    return (
      <div className="account-strip account-all" role="group" aria-label="All accounts">
        <span className="label">All accounts</span>
        <span className="account-note">Can&apos;t add £ and € together. Give your accounts the same currency in Settings.</span>
      </div>
    );
  }
  if (combined.total === null) return null; // no account has a starting balance yet: nothing to add up

  const fmt = makeFmt(hidden, combined.currency ?? DEFAULT_CURRENCY);
  return (
    <div className="account-all-wrap">
      <div className="account-strip account-all" role="group" aria-label="All accounts">
        <span className="label">All accounts</span>
        <span className={`account-val ${combined.total < 0 ? "neg" : ""}`}>{fmt.money(combined.total)}</span>
      </div>
      <ul className="account-split" aria-label="Value of each account">
        {Object.entries(accounts).map(([name, a]) => {
          const balance = accountBalance(a.capital, a.trades, a.commissions);
          return (
            <li key={name}>
              <span>{name}</span>
              <span>{balance === null ? "no starting balance" : fmt.money(balance)}</span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
