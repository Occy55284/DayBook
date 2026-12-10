"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { buildShareCard, buildWeekShareCard } from "@/lib/share-card";
import { toKey, weekStart } from "@/lib/dates";
import { CARD_H, CARD_W, drawShareCard } from "@/lib/share-card-draw";
import { useData } from "./DataProvider";
import { useCurrencySymbol } from "./Privacy";

// "Share card" button + pop-up. Paints a branded picture of the month (or the week) with its heat calendar,
// running total and win rate, that can be shared or saved. Amounts can be left off, so it is safe to post.
export default function ShareMonthCard({ mode, anchor }: { mode: "month" | "week"; anchor: Date }) {
  const year = anchor.getFullYear();
  const month = anchor.getMonth();
  const anchorKey = toKey(anchor);
  const { trades, commissions, settings } = useData();
  const symbol = useCurrencySymbol();
  const [open, setOpen] = useState(false);
  const [hideAmounts, setHideAmounts] = useState(true);
  const [note, setNote] = useState("");
  const canvas = useRef<HTMLCanvasElement>(null);
  const model = useMemo(
    () => (mode === "week" ? buildWeekShareCard(trades, commissions, anchor) : buildShareCard(trades, commissions, year, month)),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [trades, commissions, mode, anchorKey, year, month]
  );

  function show() {
    setHideAmounts(true); // always start with amounts hidden: safest for posting. Untick to show them.
    setNote("");
    setOpen(true);
  }

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    (async () => {
      // Wait for the logo and the app's font, so the picture is drawn with them.
      const logo = await new Promise<HTMLImageElement | null>((resolve) => {
        const img = new Image();
        img.onload = () => resolve(img);
        img.onerror = () => resolve(null);
        img.src = "/logo-mark.png";
      });
      try { await Promise.all([document.fonts.load('800 40px "JetBrains Mono Variable"'), document.fonts.load('600 22px "JetBrains Mono Variable"')]); } catch { /* fall back to the system mono font */ }
      const el = canvas.current;
      const ctx = el?.getContext("2d");
      if (cancelled || !el || !ctx) return;
      drawShareCard(ctx, model, { hideAmounts, logo, currency: settings.currency });
    })();
    return () => { cancelled = true; };
  }, [open, model, hideAmounts, settings.currency]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open]);

  const fileName = mode === "week"
    ? `daybook-week-${toKey(weekStart(anchor))}.png`
    : `daybook-${year}-${String(month + 1).padStart(2, "0")}.png`;
  // toBlob gives its answer to a callback (it returns nothing itself), so wait for the callback.
  const toBlob = () =>
    new Promise<Blob | null>((resolve) => {
      const el = canvas.current;
      if (!el) return resolve(null);
      el.toBlob(resolve, "image/png");
    });
  const FAILED = "Sorry, the picture could not be made. Please try again.";

  async function share() {
    const blob = await toBlob();
    if (!blob) return setNote(FAILED);
    const file = new File([blob], fileName, { type: "image/png" });
    if (navigator.canShare?.({ files: [file] })) {
      try { await navigator.share({ files: [file], title: `My ${model.label} on Daybook` }); } catch { /* closed the share sheet */ }
    } else {
      await save(blob);
    }
  }

  async function save(given?: Blob) {
    const blob = given ?? (await toBlob());
    if (!blob) return setNote(FAILED);
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url; a.download = fileName;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    setNote("Saved. Check your downloads or photos.");
  }

  if (model.tradedDays === 0) return null;

  return (
    <>
      <button type="button" className="share-btn" onClick={show}>
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M12 3v12" /><path d="M7 8l5-5 5 5" /><path d="M5 13v6a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-6" />
        </svg>
        {mode === "week" ? "Share this week's card" : `Share ${model.label.split(" ")[0]} card`}
      </button>

      {open && (
        <div className="modal-bg" onClick={() => setOpen(false)}>
          <div className="modal share-modal" role="dialog" aria-modal="true" aria-labelledby="share-title" onClick={(e) => e.stopPropagation()}>
            <h2 id="share-title">{mode === "week" ? "Share your week" : "Share your month"}</h2>
            <canvas ref={canvas} width={CARD_W} height={CARD_H} className="share-preview" role="img"
              aria-label={`Picture of your ${model.label} results`} />
            <label className="share-toggle">
              <input type="checkbox" checked={hideAmounts} onChange={(e) => setHideAmounts(e.target.checked)} />
              <span>Hide {symbol} amounts (safe to post)</span>
            </label>
            {note && <p className="muted" role="status" style={{ margin: "6px 0 0" }}>{note}</p>}
            <div className="btns">
              <button className="b-cancel" onClick={() => setOpen(false)}>Close</button>
              <button className="b-clear" onClick={() => save()}>Save</button>
              <button className="b-save" onClick={share}>Share</button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
