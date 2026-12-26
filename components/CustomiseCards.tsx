"use client";
import { useState } from "react";
import { CardId, isHidden, toggleHidden } from "@/lib/cards";
import { useData } from "./DataProvider";

// The "Customise" button and its tick-box panel. Used on the Insights and Statistics pages.
// `cards` is the list of cards that page lets you hide. Ticks save straight away, on the account.
// `alwaysShown` is the name of the card that can't be hidden (it is mentioned in the hint).
export function useCardChoices() {
  const { settings } = useData();
  const hidden = settings.hiddenCards;
  return { hidden, show: (id: CardId) => !isHidden(hidden, id) };
}

export default function CustomiseCards({ cards, alwaysShown }: {
  cards: readonly { id: CardId; label: string }[];
  alwaysShown?: string;
}) {
  const { settings, saveSettings } = useData();
  const [open, setOpen] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const hidden = settings.hiddenCards;
  // Only count this page's cards, so "3 hidden" on Statistics doesn't include cards hidden on Insights.
  const hiddenHere = cards.filter((c) => isHidden(hidden, c.id)).length;

  // If saving fails the tick box simply stays as it was.
  async function toggle(id: CardId) {
    setSaveError(null);
    const err = await saveSettings({ ...settings, hiddenCards: toggleHidden(hidden, id) });
    if (err) setSaveError(`Couldn't save: ${err}`);
  }

  return (
    <>
      <div style={{ display: "flex", justifyContent: "flex-end", marginBottom: 8 }}>
        <button type="button" className="customise-btn" aria-expanded={open} onClick={() => setOpen(!open)}>
          {open ? "Done" : hiddenHere ? `Customise (${hiddenHere} hidden)` : "Customise"}
        </button>
      </div>

      {open && (
        <div className="card" style={{ marginBottom: 12 }}>
          <div className="label">Choose what to show</div>
          <p className="amount-hint muted" style={{ marginTop: 6 }}>
            Untick anything you don&apos;t want to see. It is saved on your account, so it stays the same on every device.
            {alwaysShown ? ` ${alwaysShown} always shows.` : ""}
          </p>
          {cards.map((c) => (
            <label key={c.id} className="share-toggle">
              <input type="checkbox" checked={!isHidden(hidden, c.id)} onChange={() => toggle(c.id)} />
              <span>{c.label}</span>
            </label>
          ))}
          {saveError && <p className="neg" role="alert" style={{ margin: "6px 0 0" }}>{saveError}</p>}
        </div>
      )}
    </>
  );
}
