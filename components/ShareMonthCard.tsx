"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { buildShareCard } from "@/lib/share-card";
import { CARD_H, CARD_W, drawShareCard } from "@/lib/share-card-draw";
import { useData } from "./DataProvider";

// "Share month" button + pop-up. Paints a branded picture of the month (heat calendar, running total,
// win rate) that can be shared or saved. Amounts can be left off, so it is safe to post.
export default function ShareMonthCard({ year, month }: { year: number; month: number }) {
  const { trades, commissions } = useData();
  const [open, setOpen] = useState(false);
  const [hideAmounts, setHideAmounts] = useState(true);
  const [note, setNote] = useState("");
  const canvas = useRef<HTMLCanvasElement>(null);
  const model = useMemo(() => buildShareCard(trades, commissions, year, month), [trades, commissions, year, month]);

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
      drawShareCard(ctx, model, { hideAmounts, logo });
    })();
    return () => { cancelled = true; };
  }, [open, model, hideAmounts]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open]);

  const fileName = `daybook-${year}-${String(month + 1).padStart(2, "0")}.png`;
  const toBlob = () => new Promise<Blob | null>((resolve) => canvas.current?.toBlob(resolve, "image/png") ?? resolve(null));

  async function share() {
    const blob = await toBlob();
    if (!blob) return;
    const file = new File([blob], fileName, { type: "image/png" });
    if (navigator.canShare?.({ files: [file] })) {
      try { await navigator.share({ files: [file], title: `My ${model.monthLabel} on Daybook` }); } catch { /* closed the share sheet */ }
    } else {
      await save(blob);
    }
  }

  async function save(given?: Blob) {
    const blob = given ?? (await toBlob());
    if (!blob) return;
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
        Share {model.monthLabel.split(" ")[0]} card
      </button>

      {open && (
        <div className="modal-bg" onClick={() => setOpen(false)}>
          <div className="modal share-modal" role="dialog" aria-modal="true" aria-labelledby="share-title" onClick={(e) => e.stopPropagation()}>
            <h2 id="share-title">Share your month</h2>
            <canvas ref={canvas} width={CARD_W} height={CARD_H} className="share-preview" role="img"
              aria-label={`Picture of your ${model.monthLabel} results`} />
            <label className="share-toggle">
              <input type="checkbox" checked={hideAmounts} onChange={(e) => setHideAmounts(e.target.checked)} />
              <span>Hide £ amounts (safe to post)</span>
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
