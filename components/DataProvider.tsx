"use client";
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { DEFAULT_ACCOUNT, loadSavedAccount, pickAccount, saveAccount } from "@/lib/accounts";
import {
  Balances, CapitalEntry, Commissions, Lots, Notes, Settings, Trades, useAccounts, useCapital, useCommissions, useSettings, useTrades,
} from "@/lib/store";

// Loads your data ONCE when you sign in and shares it with every screen,
// so switching tabs is instant and never flashes empty numbers.
type Data = {
  account: string; // the account on screen (everything below belongs to it)
  accounts: string[]; // all your accounts
  switchAccount: (name: string) => void;
  addAccount: (name: string) => Promise<string | null>; // creates it and switches to it; returns an error message or null
  trades: Trades;
  lots: Lots;
  balances: Balances;
  notes: Notes;
  commissions: Commissions;
  settings: Settings;
  setDay: ReturnType<typeof useTrades>["setDay"];
  setCommission: ReturnType<typeof useCommissions>["setCommission"];
  saveSettings: ReturnType<typeof useSettings>["saveSettings"];
  capital: CapitalEntry[];
  addCapital: ReturnType<typeof useCapital>["addCapital"];
  removeCapital: ReturnType<typeof useCapital>["removeCapital"];
  ready: boolean; // everything has loaded
  failed: boolean; // something did NOT load: screens must not allow editing
  error: string | null; // the latest problem (a failed load or a failed save)
  reload: () => void;
};

const DataContext = createContext<Data | null>(null);

export function DataProvider({ children }: { children: React.ReactNode }) {
  const a = useAccounts();
  // Which account is on screen. Not known until the list of accounts has loaded; then it is the one
  // remembered on this device (if it still exists), otherwise Main Account.
  const [active, setActive] = useState<string | null>(null);
  useEffect(() => {
    if (a.ready && active === null) setActive(pickAccount(loadSavedAccount(), a.accounts));
  }, [a.ready, a.accounts, active]);
  const account = active ?? DEFAULT_ACCOUNT;

  const t = useTrades(account);
  const c = useCommissions(account);
  const s = useSettings(account);
  const k = useCapital(account);

  const switchAccount = useCallback((name: string) => { setActive(name); saveAccount(name); }, []);
  const { addAccount: createAccount } = a;
  const currency = s.settings.currency;
  const addAccount = useCallback(async (name: string) => {
    const err = await createAccount(name, currency); // the new account starts with the same £ / € symbol
    if (!err) switchAccount(name);
    return err;
  }, [createAccount, currency, switchAccount]);

  const value = useMemo<Data>(
    () => ({
      account,
      accounts: a.accounts,
      switchAccount,
      addAccount,
      trades: t.trades,
      lots: t.lots,
      balances: t.balances,
      notes: t.notes,
      commissions: c.commissions,
      settings: s.settings,
      setDay: t.setDay,
      setCommission: c.setCommission,
      saveSettings: s.saveSettings,
      capital: k.entries,
      addCapital: k.addCapital,
      removeCapital: k.removeCapital,
      ready: active !== null && a.ready && t.ready && c.ready && s.ready && k.ready,
      failed: a.failed || t.failed || c.failed || s.failed || k.failed,
      error: a.error ?? t.error ?? c.error ?? s.error ?? k.error,
      reload: () => { a.reload(); t.reload(); c.reload(); s.reload(); k.reload(); },
    }),
    [account, active, a, switchAccount, addAccount, t, c, s, k]
  );

  return <DataContext.Provider value={value}>{children}</DataContext.Provider>;
}

// Like useData, but returns null outside the app instead of throwing (for pieces that also work on their own).
export const useDataIfAvailable = (): Data | null => useContext(DataContext);

export function useData(): Data {
  const ctx = useContext(DataContext);
  if (!ctx) throw new Error("useData must be used inside <DataProvider>");
  return ctx;
}
