"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { supabase } from "./supabase";
import { DEFAULT_CURRENCY, isCurrency } from "./format";
import type { Currency } from "./format";
import { cleanHidden } from "./cards";
import { accountList } from "./accounts";
import type { AccountSnapshot } from "./capital";

// Day -> profit/loss number, e.g. { "2026-11-09": 41.1 }.
// Saved in Supabase (table: pnl_entries). Only the signed-in user's rows load.
export type Trades = Record<string, number>;
// Day -> lot size you traded that day, e.g. { "2026-11-09": 0.02 }. Display only.
export type Lots = Record<string, number>;
// Day -> the closing balance you typed for that day (when you entered the day as a balance), e.g. { "2026-11-09": 5240 }.
// Reference only: the day's profit or loss was worked out from it when you saved. Table: pnl_entries.closing_balance.
export type Balances = Record<string, number>;
// Day -> the short note you wrote about it, e.g. { "2026-11-09": "Big news day" }. Table: pnl_entries.note.
export type Notes = Record<string, string>;
export const NOTE_MAX = 200; // the database enforces the same limit
// Sunday date -> broker commission paid that day, e.g. { "2026-11-15": 45.5 }.
// Saved in Supabase (table: pnl_commissions).
export type Commissions = Record<string, number>;
// Your settings. Saved in Supabase (table: pnl_settings).
// monthlyTarget is your profit goal for a calendar month (in your currency), or null when you have not set one.
// currency is only which symbol is shown (£ or €). Amounts are never converted.
// hiddenCards is the list of Insights cards the customer chose not to see (ids from lib/cards.ts). Empty = show everything.
export type Settings = { commissionPct: number; monthlyTarget: number | null; currency: Currency; hiddenCards: string[] };
export const DEFAULT_SETTINGS: Settings = { commissionPct: 30, monthlyTarget: null, currency: DEFAULT_CURRENCY, hiddenCards: [] };

// Money in or out of the account (see lib/capital.ts for how it is used).
export type CapitalKind = "start" | "deposit" | "bonus" | "withdrawal";
export type CapitalEntry = { id: string; date: string; kind: CapitalKind; amount: number; note: string };

// Loads something when the screen opens (and again when you switch account) and says honestly how it went:
//   ready  = it loaded fine, for THIS account
//   failed = it did NOT load (so the app must not let you edit and overwrite real data)
// While a different account is still loading, `ready` stays false so the old account's numbers never show.
// `reload()` tries again.
function useLoader(account: string, run: (cancelled: () => boolean) => Promise<string | null>) {
  const [state, setState] = useState<{ account: string; status: "loading" | "ready" | "failed" }>({ account, status: "loading" });
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  const runRef = useRef(run);
  runRef.current = run;

  useEffect(() => {
    let cancelled = false;
    setState({ account, status: "loading" });
    setError(null);
    runRef
      .current(() => cancelled)
      .catch((e) => (e instanceof Error ? e.message : String(e)))
      .then((err) => {
        if (cancelled) return;
        if (err) { setError(err); setState({ account, status: "failed" }); }
        else setState({ account, status: "ready" });
      });
    return () => { cancelled = true; };
  }, [attempt, account]);

  const reload = useCallback(() => setAttempt((a) => a + 1), []);
  const status = state.account === account ? state.status : "loading";
  return { ready: status === "ready", failed: status === "failed", error, setError, reload };
}

// The account currently on screen, readable from inside a save that finishes later.
function useLatest<T>(value: T) {
  const ref = useRef(value);
  ref.current = value;
  return ref;
}

// Put one key of a map back to what it was (or remove it if it didn't exist).
function restoreKey<T>(map: Record<string, T>, key: string, previous: T | undefined) {
  const next = { ...map };
  if (previous === undefined) delete next[key];
  else next[key] = previous;
  return next;
}

export function useTrades(account: string) {
  const [trades, setTrades] = useState<Trades>({});
  const [lots, setLots] = useState<Lots>({});
  const tradesRef = useRef(trades);
  tradesRef.current = trades;
  const lotsRef = useRef(lots);
  lotsRef.current = lots;
  const [balances, setBalances] = useState<Balances>({});
  const balancesRef = useRef(balances);
  balancesRef.current = balances;
  const [notes, setNotes] = useState<Notes>({});
  const notesRef = useRef(notes);
  notesRef.current = notes;
  const accountRef = useLatest(account);

  const { ready, failed, error, setError, reload } = useLoader(account, async (cancelled) => {
    // Supabase returns at most 1000 rows per request, so load in pages.
    const all: Trades = {};
    const allLots: Lots = {};
    const allBalances: Balances = {};
    const allNotes: Notes = {};
    for (let from = 0; ; from += 1000) {
      const { data, error } = await supabase
        .from("pnl_entries")
        .select("entry_date, amount, lot_size, closing_balance, note")
        .eq("account", account)
        .range(from, from + 999);
      if (error) return error.message;
      data.forEach((r) => {
        all[r.entry_date] = Number(r.amount);
        if (r.lot_size !== null) allLots[r.entry_date] = Number(r.lot_size);
        if (r.closing_balance !== null) allBalances[r.entry_date] = Number(r.closing_balance);
        if (r.note) allNotes[r.entry_date] = r.note;
      });
      if (data.length < 1000) break;
    }
    if (!cancelled()) { setTrades(all); setLots(allLots); setBalances(allBalances); setNotes(allNotes); }
    return null;
  });

  // `value` is the day's profit/loss (null clears the day); `lot` is the lot size (optional);
  // `closing` is the closing balance it was worked out from (optional; leave it out when you typed the profit directly);
  // `note` is your short note about the day (optional; empty means no note).
  const setDay = useCallback(async (key: string, value: number | null, lot?: number | null, closing?: number | null, note?: string) => {
    const previousTrade = tradesRef.current[key];
    const previousLot = lotsRef.current[key];
    const previousBalance = balancesRef.current[key];
    const previousNote = notesRef.current[key];
    const remove = value === null || Number.isNaN(value);
    const lotValue = !remove && lot !== null && lot !== undefined && !Number.isNaN(lot) ? lot : null;
    const balanceValue = !remove && closing !== null && closing !== undefined && !Number.isNaN(closing) ? closing : null;
    const noteValue = (!remove && note?.trim()) || null;
    // Update the screen right away, then save; undo just this day if saving fails.
    setTrades((t) => {
      const next = { ...t };
      if (remove) delete next[key];
      else next[key] = value as number;
      return next;
    });
    setLots((l) => {
      const next = { ...l };
      if (lotValue === null) delete next[key];
      else next[key] = lotValue;
      return next;
    });
    setBalances((b) => {
      const next = { ...b };
      if (balanceValue === null) delete next[key];
      else next[key] = balanceValue;
      return next;
    });
    setNotes((n) => {
      const next = { ...n };
      if (noteValue === null) delete next[key];
      else next[key] = noteValue;
      return next;
    });
    setError(null);
    const { error } = remove
      ? await supabase.from("pnl_entries").delete().eq("account", account).eq("entry_date", key)
      : await supabase.from("pnl_entries").upsert(
          { account, entry_date: key, amount: value, lot_size: lotValue, closing_balance: balanceValue, note: noteValue, updated_at: new Date().toISOString() },
          { onConflict: "user_id,account,entry_date" }
        );
    if (error) {
      if (accountRef.current !== account) return; // you've moved to another account; nothing here to undo
      setTrades((t) => restoreKey(t, key, previousTrade));
      setLots((l) => restoreKey(l, key, previousLot));
      setBalances((b) => restoreKey(b, key, previousBalance));
      setNotes((n) => restoreKey(n, key, previousNote));
      setError(`Couldn't save: ${error.message}`);
    }
  }, [setError, account, accountRef]);

  return { trades, lots, balances, notes, setDay, ready, failed, error, reload };
}

export function useCommissions(account: string) {
  const [commissions, setCommissions] = useState<Commissions>({});
  const commissionsRef = useRef(commissions);
  commissionsRef.current = commissions;
  const accountRef = useLatest(account);

  const { ready, failed, error, setError, reload } = useLoader(account, async (cancelled) => {
    const all: Commissions = {};
    for (let from = 0; ; from += 1000) {
      const { data, error } = await supabase
        .from("pnl_commissions")
        .select("entry_date, amount")
        .eq("account", account)
        .range(from, from + 999);
      if (error) return error.message;
      data.forEach((r) => (all[r.entry_date] = Number(r.amount)));
      if (data.length < 1000) break;
    }
    if (!cancelled()) setCommissions(all);
    return null;
  });

  const setCommission = useCallback(async (key: string, value: number | null) => {
    const previous = commissionsRef.current[key];
    const remove = value === null || Number.isNaN(value);
    setCommissions((c) => {
      const next = { ...c };
      if (remove) delete next[key];
      else next[key] = value as number;
      return next;
    });
    setError(null);
    const { error } = remove
      ? await supabase.from("pnl_commissions").delete().eq("account", account).eq("entry_date", key)
      : await supabase.from("pnl_commissions").upsert(
          { account, entry_date: key, amount: value, updated_at: new Date().toISOString() },
          { onConflict: "user_id,account,entry_date" }
        );
    if (error) {
      if (accountRef.current !== account) return;
      setCommissions((c) => restoreKey(c, key, previous));
      setError(`Couldn't save commission: ${error.message}`);
    }
  }, [setError, account, accountRef]);

  return { commissions, setCommission, ready, failed, error, reload };
}

export function useSettings(account: string) {
  const [settings, setSettings] = useState<Settings>(DEFAULT_SETTINGS);
  const accountRef = useLatest(account);

  const { ready, failed, error, reload } = useLoader(account, async (cancelled) => {
    const { data, error } = await supabase
      .from("pnl_settings")
      .select("commission_pct, monthly_target, currency, hidden_cards")
      .eq("account", account)
      .maybeSingle();
    if (error) return error.message;
    if (cancelled()) return null;
    if (!data) setSettings(DEFAULT_SETTINGS); // a new account starts from the defaults, never the previous account's settings
    else {
      setSettings({
        commissionPct: Number(data.commission_pct),
        monthlyTarget: data.monthly_target === null ? null : Number(data.monthly_target),
        currency: isCurrency(data.currency) ? data.currency : DEFAULT_CURRENCY,
        hiddenCards: cleanHidden(data.hidden_cards),
      });
    }
    return null;
  });

  // Returns an error message, or null when it saved fine.
  const saveSettings = useCallback(async (s: Settings): Promise<string | null> => {
    const { error } = await supabase.from("pnl_settings").upsert(
      { account, commission_pct: s.commissionPct, monthly_target: s.monthlyTarget, currency: s.currency, hidden_cards: s.hiddenCards, updated_at: new Date().toISOString() },
      { onConflict: "user_id,account" }
    );
    if (error) return error.message;
    if (accountRef.current === account) setSettings(s);
    return null;
  }, [account, accountRef]);

  return { settings, ready, failed, error, reload, saveSettings };
}

export function useCapital(account: string) {
  const [entries, setEntries] = useState<CapitalEntry[]>([]);
  const entriesRef = useRef(entries);
  entriesRef.current = entries;
  const accountRef = useLatest(account);

  const { ready, failed, error, setError, reload } = useLoader(account, async (cancelled) => {
    const all: CapitalEntry[] = [];
    for (let from = 0; ; from += 1000) {
      const { data, error } = await supabase
        .from("pnl_capital")
        .select("id, entry_date, kind, amount, note")
        .eq("account", account)
        .order("entry_date", { ascending: true })
        .order("created_at", { ascending: true })
        .range(from, from + 999);
      if (error) return error.message;
      data.forEach((r) =>
        all.push({ id: r.id, date: r.entry_date, kind: r.kind as CapitalKind, amount: Number(r.amount), note: r.note ?? "" })
      );
      if (data.length < 1000) break;
    }
    if (!cancelled()) setEntries(all);
    return null;
  });

  // Saves first, then shows it, so a failed save never leaves a made-up line on screen.
  // Returns an error message, or null when it saved fine.
  const addCapital = useCallback(async (e: Omit<CapitalEntry, "id">): Promise<string | null> => {
    setError(null);
    const { data, error } = await supabase
      .from("pnl_capital")
      .insert({ account, entry_date: e.date, kind: e.kind, amount: e.amount, note: e.note.trim() || null })
      .select("id")
      .single();
    if (error) return error.message;
    if (accountRef.current !== account) return null; // switched account while saving; it is saved, just not shown here
    setEntries((list) =>
      [...list, { ...e, id: data.id }].sort((a, b) => a.date.localeCompare(b.date))
    );
    return null;
  }, [setError, account, accountRef]);

  const removeCapital = useCallback(async (id: string) => {
    const before = entriesRef.current;
    setEntries((list) => list.filter((x) => x.id !== id));
    setError(null);
    const { error } = await supabase.from("pnl_capital").delete().eq("id", id);
    if (error) {
      if (accountRef.current !== account) return;
      setEntries(before);
      setError(`Couldn't remove: ${error.message}`);
    }
  }, [setError, account, accountRef]);

  return { entries, addCapital, removeCapital, ready, failed, error, reload };
}

// The list of your accounts. An account exists once it has a settings row, so adding one saves that row.
// "Main Account" is always in the list. `ready` is false until the list has loaded.
export function useAccounts() {
  const [names, setNames] = useState<string[]>(accountList([]));

  const { ready, failed, error, reload } = useLoader("", async (cancelled) => {
    const { data, error } = await supabase.from("pnl_settings").select("account").order("updated_at", { ascending: true });
    if (error) return error.message;
    if (!cancelled()) setNames(accountList(data.map((r) => r.account as string)));
    return null;
  });

  // Returns an error message, or null when the account was created.
  const addAccount = useCallback(async (name: string, currency: Currency): Promise<string | null> => {
    const { error } = await supabase.from("pnl_settings").insert({ account: name, currency });
    if (error) return error.message;
    setNames((list) => accountList([...list, name]));
    return null;
  }, []);

  return { accounts: names, addAccount, ready, failed, error, reload };
}

// Every account's numbers at once, so the app can show all accounts added together.
// Reads only (nothing here can change data). Loads again whenever you switch account, so a change
// you made in the other account is picked up. `byAccount` is keyed by account name.
export function useEveryAccount(account: string) {
  const [byAccount, setByAccount] = useState<Record<string, AccountSnapshot>>({});

  const { ready, failed, error, reload } = useLoader(account, async (cancelled) => {
    const snaps: Record<string, AccountSnapshot> = {};
    const get = (name: string): AccountSnapshot => (snaps[name] ??= { currency: DEFAULT_CURRENCY, capital: [], trades: {}, commissions: {} });

    // Supabase returns at most 1000 rows per request, so each table loads in pages.
    async function pages(table: string, columns: string, each: (r: Record<string, unknown>) => void): Promise<string | null> {
      for (let from = 0; ; from += 1000) {
        const { data, error } = await supabase.from(table).select(columns).order("id").range(from, from + 999);
        if (error) return error.message;
        (data as unknown as Record<string, unknown>[]).forEach(each);
        if (data.length < 1000) return null;
      }
    }

    const settings = await supabase.from("pnl_settings").select("account, currency");
    if (settings.error) return settings.error.message;
    settings.data.forEach((r) => { get(r.account as string).currency = isCurrency(r.currency) ? r.currency : DEFAULT_CURRENCY; });
    get("Main Account"); // always exists, even before it has a settings row

    const problem =
      (await pages("pnl_entries", "account, entry_date, amount", (r) => { get(r.account as string).trades[r.entry_date as string] = Number(r.amount); })) ??
      (await pages("pnl_commissions", "account, entry_date, amount", (r) => { get(r.account as string).commissions[r.entry_date as string] = Number(r.amount); })) ??
      (await pages("pnl_capital", "id, account, entry_date, kind, amount, note", (r) => {
        get(r.account as string).capital.push({ id: r.id as string, date: r.entry_date as string, kind: r.kind as CapitalKind, amount: Number(r.amount), note: (r.note as string | null) ?? "" });
      }));
    if (problem) return problem;
    if (!cancelled()) setByAccount(snaps);
    return null;
  });

  return { byAccount, ready, failed, error, reload };
}
