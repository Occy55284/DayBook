"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { buildShareCard, buildWeekShareCard } from "@/lib/share-card";
import { toKey, weekStart } from "@/lib/dates";
import { CARD_H, CARD_W, SHARE_THEMES, drawShareCard } from "@/lib/share-card-draw";
import type { ShareThemeId } from "@/lib/share-card-draw";
import { supabase } from "@/lib/supabase";
import { useData } from "./DataProvider";
import { useCurrencySymbol } from "./Privacy";

// "Share card" button + pop-up. Paints a picture of the month (or the week) that can be shared or saved.
// Amounts can be left off, so it is safe to post. The owner can also switch to an invite card, which
// advertises Daybook (only the owner can make invite codes, so only the owner is offered it).
export default function ShareMonthCard({ mode, anchor }: { mode: "month" | "week"; anchor: Date }) {
  const year = anchor.getFullYear();
  const month = anchor.getMonth();
  const anchorKey = toKey(anchor);
  const { trades, commissions, settings } = useData();
  const symbol = useCurrencySymbol();
  const [open, setOpen] = useState(false);
  const [hideAmounts, setHideAmounts] = useState(true);
  const [note, setNote] = useState("");
  const [theme, setTheme] = useState<ShareThemeId>("neon");
  const [isOwner, setIsOwner] = useState(false);
  const [invite, setInvite] = useState(false);
  const [ready, setReady] = useState(false);     // logo and font loaded, so the card can be drawn
  const [replay, setReplay] = useState(0);       // goes up by one each time the intro animation should play again
  const canvas = useRef<HTMLCanvasElement>(null);
  const logoRef = useRef<HTMLImageElement | null>(null);
  const paintRef = useRef<((progress: number) => void) | null>(null);
  const rafRef = useRef(0);
  const intro = useRef(true);                    // true until the opening animation has played
  const model = useMemo(
    () => (mode === "week" ? buildWeekShareCard(trades, commissions, anchor) : buildShareCard(trades, commissions, year, month)),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [trades, commissions, mode, anchorKey, year, month]
  );

  function show() {
    setHideAmounts(true); // always start with amounts hidden: safest for posting. Untick to show them.
    setInvite(false);    // the advert is never on unless you switch it on this time
    setNote("");
    try {
      const saved = localStorage.getItem("daybook-share-theme");
      if (SHARE_THEMES.some((t) => t.id === saved)) setTheme(saved as ShareThemeId);
    } catch { /* storage blocked: keep the default theme */ }
    intro.current = true;
    setOpen(true);
  }

  function pickTheme(id: ShareThemeId) {
    setTheme(id);
    try { localStorage.setItem("daybook-share-theme", id); } catch { /* not saved, still applied */ }
  }

  function playAgain() {
    intro.current = true;
    setReplay((n) => n + 1);
  }

  // The database only lets an admin see their own row, so finding one means this is the owner.
  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    (async () => {
      const { data } = await supabase.from("app_admins").select("user_id").maybeSingle();
      if (!cancelled) setIsOwner(!!data);
    })();
    return () => { cancelled = true; };
  }, [open]);

  // Step 1: wait for the logo and the app's font, so the picture is drawn with them.
  useEffect(() => {
    if (!open) { setReady(false); return; }
    let cancelled = false;
    (async () => {
      const logo = await new Promise<HTMLImageElement | null>((resolve) => {
        const img = new Image();
        img.onload = () => resolve(img);
        img.onerror = () => resolve(null);
        img.src = "/logo-mark.png";
      });
      try { await Promise.all([document.fonts.load('800 40px "JetBrains Mono Variable"'), document.fonts.load('600 22px "JetBrains Mono Variable"')]); } catch { /* fall back to the system mono font */ }
      if (cancelled) return;
      logoRef.current = logo;
      setReady(true);
    })();
    return () => { cancelled = true; };
  }, [open]);

  // Step 2: draw. The first draw fades and rises into place; later changes (theme, hide amounts) just redraw at once.
  useEffect(() => {
    if (!open || !ready) return;
    const el = canvas.current;
    const ctx = el?.getContext("2d");
    if (!el || !ctx) return;
    const paint = (progress: number) =>
      drawShareCard(ctx, model, { hideAmounts, logo: logoRef.current, currency: settings.currency, theme, progress, invite: isOwner && invite });
    paintRef.current = paint;
    cancelAnimationFrame(rafRef.current);
    const reduced = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    if (!intro.current || reduced) { paint(1); return; }
    const start = performance.now(), DURATION = 700;
    const frame = (now: number) => {
      const t = Math.min(1, (now - start) / DURATION);
      paint(t);
      if (t < 1) rafRef.current = requestAnimationFrame(frame);
      else intro.current = false;
    };
    rafRef.current = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(rafRef.current);
  }, [open, ready, model, hideAmounts, theme, settings.currency, replay, isOwner, invite]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open]);

  const suffix = isOwner && invite ? "-invite" : "";
  const fileName = mode === "week"
    ? `daybook-week-${toKey(weekStart(anchor))}${suffix}.png`
    : `daybook-${year}-${String(month + 1).padStart(2, "0")}${suffix}.png`;
  // toBlob gives its answer to a callback (it returns nothing itself), so wait for the callback.
  const toBlob = () =>
    new Promise<Blob | null>((resolve) => {
      const el = canvas.current;
      if (!el) return resolve(null);
      // Saving mid-animation must still give the finished card: stop the animation and draw the final picture.
      cancelAnimationFrame(rafRef.current);
      intro.current = false;
      paintRef.current?.(1);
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
              aria-label={`Picture of your ${model.label} results`} onClick={playAgain} title="Tap to replay" />
            <div className="share-themes" role="radiogroup" aria-label="Card colours">
              {SHARE_THEMES.map((t) => (
                <button key={t.id} type="button" role="radio" aria-checked={theme === t.id} aria-label={t.name}
                  className={`share-swatch${theme === t.id ? " on" : ""}`} onClick={() => pickTheme(t.id)}>
                  <i style={{ background: t.win, boxShadow: `0 0 10px ${t.win}` }} />
                  {t.name}
                </button>
              ))}
            </div>
            <label className="share-toggle">
              <input type="checkbox" checked={hideAmounts} onChange={(e) => setHideAmounts(e.target.checked)} />
              <span>Hide {symbol} amounts (safe to post)</span>
            </label>
            {isOwner && (
              <label className="share-toggle">
                <input type="checkbox" checked={invite} onChange={(e) => setInvite(e.target.checked)} />
                <span>Invite people to Daybook</span>
              </label>
            )}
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
