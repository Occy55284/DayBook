"use client";
import { useState } from "react";
import { checkNewAccountName } from "@/lib/accounts";
import { useData } from "./DataProvider";

// Pick which trading account you are looking at, or add another one. Each account has its own
// trades, commission, settings and money in/out. Shown under the logo on every signed-in screen.
export default function AccountSwitcher() {
  const { account, accounts, switchAccount, addAccount, failed, ready } = useData();
  const [adding, setAdding] = useState(false);
  const [name, setName] = useState("");
  const [problem, setProblem] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function create() {
    const checked = checkNewAccountName(name, accounts);
    if ("error" in checked) { setProblem(checked.error); return; }
    setBusy(true);
    const err = await addAccount(checked.name);
    setBusy(false);
    if (err) { setProblem(`Couldn't add the account: ${err}`); return; }
    setAdding(false);
    setName("");
    setProblem(null);
  }

  function cancel() { setAdding(false); setName(""); setProblem(null); }

  return (
    <nav className="acct-switch" aria-label="Trading accounts">
      <div className="acct-row" role="radiogroup" aria-label="Which account to show">
        {accounts.map((a) => (
          <button
            key={a}
            type="button"
            role="radio"
            aria-checked={a === account}
            className={a === account ? "on" : ""}
            disabled={busy}
            onClick={() => a !== account && switchAccount(a)}
          >
            {a}
          </button>
        ))}
        {!adding && (
          <button type="button" className="acct-add" disabled={failed || !ready} onClick={() => setAdding(true)}>
            + Add account
          </button>
        )}
      </div>
      {adding && (
        <div className="acct-new">
          <label className="label" htmlFor="new-account">Name of the new account</label>
          <input
            id="new-account"
            className="settings-input"
            style={{ fontSize: 18 }}
            placeholder="e.g. Account 2"
            maxLength={40}
            autoFocus
            value={name}
            onChange={(e) => { setName(e.target.value); setProblem(null); }}
            onKeyDown={(e) => { if (e.key === "Enter") create(); if (e.key === "Escape") cancel(); }}
          />
          {problem && <p className="amount-hint neg" role="alert">{problem}</p>}
          <div className="acct-new-actions">
            <button type="button" className="b-save" onClick={create} disabled={busy}>{busy ? "Adding…" : "Add account"}</button>
            <button type="button" className="b-clear" onClick={cancel} disabled={busy}>Cancel</button>
          </div>
        </div>
      )}
    </nav>
  );
}
