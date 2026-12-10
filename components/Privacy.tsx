"use client";
import { createContext, useContext, useEffect, useMemo, useState } from "react";
import { makeFmt } from "@/lib/privacy";
import { DEFAULT_CURRENCY } from "@/lib/format";
import type { Currency } from "@/lib/format";
import { useDataIfAvailable } from "./DataProvider";

const KEY = "daybook-privacy";

// Privacy mode for screen sharing. `hidden` = every money amount and % is shown as dots.
// The choice is remembered on this device. Until it has been read, everything counts as hidden,
// so a screen share never catches the real numbers flashing up first.
// `currency` is the £ / € choice from Settings, carried here so every screen can ask for it in one place.
type Privacy = { hidden: boolean; toggle: () => void; currency: Currency };
const PrivacyContext = createContext<Privacy>({ hidden: false, toggle: () => {}, currency: DEFAULT_CURRENCY }); // outside the app (tests, previews): not hidden

export function PrivacyProvider({ children }: { children: React.ReactNode }) {
  const currency = useDataIfAvailable()?.settings.currency ?? DEFAULT_CURRENCY; // no account data (tests, previews): £
  const [hidden, setHidden] = useState<boolean | null>(null);
  useEffect(() => {
    let saved = false;
    try { saved = localStorage.getItem(KEY) === "on"; } catch { /* storage blocked: privacy off */ }
    setHidden(saved);
  }, []);
  const value = useMemo<Privacy>(
    () => ({
      hidden: hidden ?? true,
      toggle: () =>
        setHidden((h) => {
          const next = !(h ?? true);
          try { localStorage.setItem(KEY, next ? "on" : "off"); } catch { /* ignore */ }
          return next;
        }),
      currency,
    }),
    [hidden, currency]
  );
  return <PrivacyContext.Provider value={value}>{children}</PrivacyContext.Provider>;
}

export const usePrivacy = () => useContext(PrivacyContext);

// The formatters every screen uses for money and %: real numbers, or dots in privacy mode.
export function useFmt() {
  const { hidden, currency } = usePrivacy();
  return useMemo(() => makeFmt(hidden, currency), [hidden, currency]);
}

// Just the symbol ("£" or "€"), for labels such as "Amount (£)".
export function useCurrencySymbol(): string {
  return useFmt().parts(0).symbol;
}
