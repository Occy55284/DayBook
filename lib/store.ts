"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { supabase } from "./supabase";
import { DEFAULT_CURRENCY, isCurrency } from "./format";
import type { Currency } from "./format";
import { cleanHidden } from "./cards";

// Day -> profit/loss number, e.g. { "2026-11-09": 41.1 }.
// Saved in Supabase (table: pnl_entries). Only the signed-in user's rows load.
export type Trades = Record<string, number>;
// Day -> lot size you traded that day, e.g. { "2026-11-09": 0.02 }. Display only.
export type Lots = Record<string, number>;
// Day -> the closing balance you typed for that day (when you entered the day as a balance), e.g. { "2026-11-09": 5240 }.
// Reference only: the day's profit or loss was worked out from it when you saved. Table: pnl_entries.closing_balance.
export type Balances = Record<string, number>;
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

const ACCOUNT = "Main Account";

// Loads something when the screen opens and says honestly how it went:
//   ready  = it loaded fine
//   failed = it did NOT load (so the app must not let you edit and overwrite real data)
// `reload()` tries again.
function useLoader(run: (cancelled: () => boolean) => Promise<string | null>) {
  const [status, setStatus] = useState<"loading" | "ready" | "failed">("loading");
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  const runRef = useRef(run);
  runRef.current = run;

  useEffect(() => {
    let cancelled = false;
    setStatus("loading");
    setError(null);
    runRef
      .current(() => cancelled)
      .catch((e) => (e instanceof Error ? e.message : String(e)))
      .then((err) => {
        if (cancelled) return;
        if (err) { setError(err); setStatus("failed"); }
        else setStatus("ready");
      });
    return () => { cancelled = true; };
  }, [attempt]);

  const reload = useCallback(() => setAttempt((a) => a + 1), []);
  return { ready: status === "ready", failed: status === "failed", error, setError, reload };
}

// Put one key of a map back to what it was (or remove it if it didn't exist).
function restoreKey(map: Record<string, number>, key: string, previous: number | undefined) {
  const next = { ...map };
  if (previous === undefined) delete next[key];
  else next[key] = previous;
  return next;
}

export function useTrades() {
  const [trades, setTrades] = useState<Trades>({});
  const [lots, setLots] = useState<Lots>({});
  const tradesRef = useRef(trades);
  tradesRef.current = trades;
  const lotsRef = useRef(lots);
  lotsRef.current = lots;
  const [balances, setBalances] = useState<Balances>({});
  const balancesRef = useRef(balances);
  balancesRef.current = balances;

  const { ready, failed, error, setError, reload } = useLoader(async (cancelled) => {
    // Supabase returns at most 1000 rows per request, so load in pages.
    const all: Trades = {};
    const allLots: Lots = {};
    const allBalances: Balances = {};
    for (let from = 0; ; from += 1000) {
      const { data, error } = await supabase
        .from("pnl_entries")
        .select("entry_date, amount, lot_size, closing_balance")
        .eq("account", ACCOUNT)
        .range(from, from + 999);
      if (error) return error.message;
      data.forEach((r) => {
        all[r.entry_date] = Number(r.amount);
        if (r.lot_size !== null) allLots[r.entry_date] = Number(r.lot_size);
        if (r.closing_balance !== null) allBalances[r.entry_date] = Number(r.closing_balance);
      });
      if (data.length < 1000) break;
    }
    if (!cancelled()) { setTrades(all); setLots(allLots); setBalances(allBalances); }
    return null;
  });

  // `value` is the day's profit/loss (null clears the day); `lot` is the lot size (optional);
  // `closing` is the closing balance it was worked out from (optional; leave it out when you typed the profit directly).
  const setDay = useCallback(async (key: string, value: number | null, lot?: number | null, closing?: number | null) => {
    const previousTrade = tradesRef.current[key];
    const previousLot = lotsRef.current[key];
    const previousBalance = balancesRef.current[key];
    const remove = value === null || Number.isNaN(value);
    const lotValue = !remove && lot !== null && lot !== undefined && !Number.isNaN(lot) ? lot : null;
    const balanceValue = !remove && closing !== null && closing !== undefined && !Number.isNaN(closing) ? closing : null;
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
    setError(null);
    const { error } = remove
      ? await supabase.from("pnl_entries").delete().eq("account", ACCOUNT).eq("entry_date", key)
      : await supabase.from("pnl_entries").upsert(
          { account: ACCOUNT, entry_date: key, amount: value, lot_size: lotValue, closing_balance: balanceValue, updated_at: new Date().toISOString() },
          { onConflict: "user_id,account,entry_date" }
        );
    if (error) {
      setTrades((t) => restoreKey(t, key, previousTrade));
      setLots((l) => restoreKey(l, key, previousLot));
      setBalances((b) => restoreKey(b, key, previousBalance));
      setError(`Couldn't save: ${error.message}`);
    }
  }, [setError]);

  return { trades, lots, balances, setDay, ready, failed, error, reload };
}

export function useCommissions() {
  const [commissions, setCommissions] = useState<Commissions>({});
  const commissionsRef = useRef(commissions);
  commissionsRef.current = commissions;

  const { ready, failed, error, setError, reload } = useLoader(async (cancelled) => {
    const all: Commissions = {};
    for (let from = 0; ; from += 1000) {
      const { data, error } = await supabase
        .from("pnl_commissions")
        .select("entry_date, amount")
        .eq("account", ACCOUNT)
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
      ? await supabase.from("pnl_commissions").delete().eq("account", ACCOUNT).eq("entry_date", key)
      : await supabase.from("pnl_commissions").upsert(
          { account: ACCOUNT, entry_date: key, amount: value, updated_at: new Date().toISOString() },
          { onConflict: "user_id,account,entry_date" }
        );
    if (error) {
      setCommissions((c) => restoreKey(c, key, previous));
      setError(`Couldn't save commission: ${error.message}`);
    }
  }, [setError]);

  return { commissions, setCommission, ready, failed, error, reload };
}

export function useSettings() {
  const [settings, setSettings] = useState<Settings>(DEFAULT_SETTINGS);

  const { ready, failed, error, reload } = useLoader(async (cancelled) => {
    const { data, error } = await supabase
      .from("pnl_settings")
      .select("commission_pct, monthly_target, currency, hidden_cards")
      .eq("account", ACCOUNT)
      .maybeSingle();
    if (error) return error.message;
    if (data && !cancelled()) {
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
      { account: ACCOUNT, commission_pct: s.commissionPct, monthly_target: s.monthlyTarget, currency: s.currency, hidden_cards: s.hiddenCards, updated_at: new Date().toISOString() },
      { onConflict: "user_id,account" }
    );
    if (error) return error.message;
    setSettings(s);
    return null;
  }, []);

  return { settings, ready, failed, error, reload, saveSettings };
}

export function useCapital() {
  const [entries, setEntries] = useState<CapitalEntry[]>([]);
  const entriesRef = useRef(entries);
  entriesRef.current = entries;

  const { ready, failed, error, setError, reload } = useLoader(async (cancelled) => {
    const all: CapitalEntry[] = [];
    for (let from = 0; ; from += 1000) {
      const { data, error } = await supabase
        .from("pnl_capital")
        .select("id, entry_date, kind, amount, note")
        .eq("account", ACCOUNT)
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
      .insert({ account: ACCOUNT, entry_date: e.date, kind: e.kind, amount: e.amount, note: e.note.trim() || null })
      .select("id")
      .single();
    if (error) return error.message;
    setEntries((list) =>
      [...list, { ...e, id: data.id }].sort((a, b) => a.date.localeCompare(b.date))
    );
    return null;
  }, [setError]);

  const removeCapital = useCallback(async (id: string) => {
    const before = entriesRef.current;
    setEntries((list) => list.filter((x) => x.id !== id));
    setError(null);
    const { error } = await supabase.from("pnl_capital").delete().eq("id", id);
    if (error) {
      setEntries(before);
      setError(`Couldn't remove: ${error.message}`);
    }
  }, [setError]);

  return { entries, addCapital, removeCapital, ready, failed, error, reload };
}
