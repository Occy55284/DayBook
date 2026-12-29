import { DEFAULT_CURRENCY, money } from "./format";
import type { Currency } from "./format";
import type { ShareCardModel, ShareCell } from "./share-card";
import { periodVibe } from "./week";

// Paints the shareable month card onto a canvas (a 1080 x 1350 picture, the 4:5 shape social apps like).
// Browser only. `hideAmounts` leaves every money figure off the card: it shows only wins, losses and percentages.
export const CARD_W = 1080;
export const CARD_H = 1350;

const GREEN = "#3dff8b";
const RED = "#ff4d6d";
const ACCENT = "#3b9eff";
const MUTED = "#7f97b8";
const TEXT = "#dbe9ff";
// Where people can find Daybook (shown on the card). The app is invite-only, so the card says so.
const SITE = "occy-daybook-app.vercel.app";
const MONO = '"JetBrains Mono Variable", ui-monospace, "SF Mono", monospace';

// Same colours as the calendar's heat cells (app/terminal.css).
const WIN_FILL = ["#0b2417", "#0e3a22", "#12582f", "#1a8a47"];
const WIN_EDGE = ["#145a31", "#1c8a49", "#25b45f", GREEN];
const LOSS_FILL = ["#2a0f16", "#44151f", "#66202e", "#8a2a3d"];
const LOSS_EDGE = ["#55202c", "#7a2c3d", "#a63a50", RED];

// Colour themes for the card. `win` is the colour of profit (numbers, line, winning days); `accent` is the frame and date.
// Losses stay red in every theme, so a bad day always looks like a bad day.
export type ShareThemeId = "neon" | "cyber" | "gold" | "violet";
export const SHARE_THEMES: { id: ShareThemeId; name: string; win: string; accent: string }[] = [
  { id: "neon", name: "Neon", win: GREEN, accent: ACCENT },
  { id: "cyber", name: "Cyber", win: "#38e8ff", accent: "#3b9eff" },
  { id: "gold", name: "Gold", win: "#ffc83d", accent: "#ff9d2e" },
  { id: "violet", name: "Violet", win: "#c58bff", accent: "#8b6bff" },
];

// Blend two #rrggbb colours: t=0 is all `a`, t=1 is all `b`.
function mix(a: string, b: string, t: number): string {
  const n = (h: string, i: number) => parseInt(h.slice(1 + i * 2, 3 + i * 2), 16);
  const c = [0, 1, 2].map((i) => Math.round(n(a, i) + (n(b, i) - n(a, i)) * t));
  return `#${c.map((v) => v.toString(16).padStart(2, "0")).join("")}`;
}
const rgba = (hex: string, a: number) => `rgba(${parseInt(hex.slice(1, 3), 16)},${parseInt(hex.slice(3, 5), 16)},${parseInt(hex.slice(5, 7), 16)},${a})`;
const easeOut = (t: number) => 1 - Math.pow(1 - Math.min(1, Math.max(0, t)), 3);

const signedMoney = (n: number, currency: Currency) => `${n >= 0 ? "+" : "-"}${money(Math.abs(n), currency)}`;

function spaced(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, gap: number, align: "left" | "right" | "center" = "left") {
  // Canvas has no letter-spacing everywhere, so place each letter ourselves.
  const widths = [...text].map((c) => ctx.measureText(c).width + gap);
  const total = widths.reduce((a, b) => a + b, 0) - gap;
  let cx = align === "left" ? x : align === "right" ? x - total : x - total / 2;
  const prev = ctx.textAlign;
  ctx.textAlign = "left";
  [...text].forEach((c, i) => { ctx.fillText(c, cx, y); cx += widths[i]; });
  ctx.textAlign = prev;
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

// A short "vibe" label for the period, picked from how it went.
function vibeOf(m: ShareCardModel, GREEN: string, ACCENT: string): { text: string; colour: string } {
  const v = periodVibe(m.kind, m.winDays, m.lossDays, m.net);
  if (!v) return { text: "", colour: MUTED };
  return { text: v.text, colour: v.tone === "win" ? GREEN : v.tone === "loss" ? RED : ACCENT };
}

// How many green days in a row, counting back from the latest logged day.
function greenStreak(m: ShareCardModel): number {
  const logged = m.rows.flat().filter((c) => c && c.value !== null) as { value: number }[];
  let n = 0;
  for (let i = logged.length - 1; i >= 0 && logged[i].value > 0; i--) n++;
  return n;
}

// A little rocket, drawn from shapes (an emoji would look different on every phone). It points along +x, so the
// caller turns it to follow the line. (0,0) is the middle of the rocket; `flicker` (0..1) makes the flame dance.
function rocket(ctx: CanvasRenderingContext2D, x: number, y: number, angle: number, colour: string, flicker: number) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.scale(1.5, 1.5);
  // Flame
  const len = 20 + flicker * 9;
  const flame = ctx.createLinearGradient(-18, 0, -18 - len, 0);
  flame.addColorStop(0, "#fff3b0"); flame.addColorStop(0.45, "#ffb02e"); flame.addColorStop(1, "rgba(255,90,40,0)");
  ctx.fillStyle = flame;
  ctx.shadowColor = "#ff9d2e"; ctx.shadowBlur = 18;
  ctx.beginPath(); ctx.moveTo(-17, -5); ctx.quadraticCurveTo(-18 - len * 0.7, 0, -18 - len, 0); ctx.quadraticCurveTo(-18 - len * 0.7, 0, -17, 5); ctx.closePath(); ctx.fill();
  ctx.shadowBlur = 0;
  // Fins
  ctx.fillStyle = colour;
  ctx.beginPath(); ctx.moveTo(-18, -8); ctx.lineTo(-29, -17); ctx.lineTo(-6, -9); ctx.closePath(); ctx.fill();
  ctx.beginPath(); ctx.moveTo(-18, 8); ctx.lineTo(-29, 17); ctx.lineTo(-6, 9); ctx.closePath(); ctx.fill();
  // Body
  ctx.shadowColor = colour; ctx.shadowBlur = 16;
  ctx.fillStyle = "#eef5ff";
  ctx.beginPath(); ctx.moveTo(-19, -9); ctx.quadraticCurveTo(9, -14, 30, 0); ctx.quadraticCurveTo(9, 14, -19, 9); ctx.closePath(); ctx.fill();
  ctx.shadowBlur = 0;
  // Nose stripe and window
  ctx.fillStyle = colour;
  ctx.beginPath(); ctx.moveTo(19, -8); ctx.quadraticCurveTo(27, -4, 30, 0); ctx.quadraticCurveTo(27, 4, 19, 8); ctx.quadraticCurveTo(22, 0, 19, -8); ctx.fill();
  ctx.fillStyle = "#0b1a33"; ctx.beginPath(); ctx.arc(5, 0, 5.5, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = colour; ctx.beginPath(); ctx.arc(5, 0, 3.2, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

// A rounded "pill" label with a glowing edge. Returns nothing; draws it right-aligned at x.
function chip(ctx: CanvasRenderingContext2D, text: string, right: number, baseline: number, colour: string) {
  ctx.save();
  ctx.font = `700 24px ${MONO}`;
  const gap = 3;
  const w = [...text].reduce((a, c) => a + ctx.measureText(c).width + gap, -gap) + 40;
  const h = 46, x = right - w, y = baseline - 32;
  roundRect(ctx, x, y, w, h, h / 2);
  ctx.fillStyle = "rgba(255,255,255,0.04)";
  ctx.shadowColor = colour; ctx.shadowBlur = 18;
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.strokeStyle = colour; ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = colour;
  spaced(ctx, text, x + w / 2, baseline, gap, "center");
  ctx.restore();
}

// A five-point star, used to crown the best day of the week.
function star(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, colour: string) {
  ctx.save();
  ctx.fillStyle = colour; ctx.shadowColor = colour; ctx.shadowBlur = 18;
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const angle = -Math.PI / 2 + (i * Math.PI) / 5;
    const radius = i % 2 ? r * 0.45 : r; // alternate between the points and the dents
    const px = x + Math.cos(angle) * radius, py = y + Math.sin(angle) * radius;
    if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

// The week card's day-by-day chart: one "LED meter" column per day. Green days light up segments upward from the
// baseline, red days light them downward, and the height follows the size of the day. Unlit segments stay faintly
// visible so the whole thing reads like a glowing equaliser. The best day gets a star.
function weekBars(
  ctx: CanvasRenderingContext2D,
  cells: (ShareCell | null)[],
  o: { left: number; width: number; top: number; GREEN: string; hideAmounts: boolean; prog: number; sm: (n: number) => string }
) {
  const { left, width, top, GREEN, hideAmounts, prog, sm } = o;
  const bottom = 1058;          // the chart lives between these two heights
  const SEG = 14, STEP = 20;               // one lit segment is 14 tall, and a new one starts every 20
  const gap = 12, colW = (width - gap * 4) / 5, bw = colW * 0.62;
  const DAYS = ["MON", "TUE", "WED", "THU", "FRI"];

  const vals = [0, 1, 2, 3, 4].map((c) => cells[c]?.value ?? null);
  const logged = vals.filter((v): v is number => v !== null);
  const hi = Math.max(0, ...logged), lo = Math.min(0, ...logged);
  const scale = (bottom - top) / (hi - lo || 1);      // pixels per pound
  const zero = top + hi * scale;                      // where "break even" sits
  const bestVal = logged.length ? Math.max(...logged) : null;
  const upN = Math.round((hi * scale) / STEP), downN = Math.round((-lo * scale) / STEP);

  // Faint guide lines, then a glowing baseline that fades out at both ends.
  ctx.save();
  ctx.setLineDash([8, 10]); ctx.strokeStyle = "#13223d"; ctx.lineWidth = 2;
  for (const k of [1 / 3, 2 / 3, 1]) {
    if (hi <= 0) break;
    const y = zero - hi * scale * k;
    ctx.beginPath(); ctx.moveTo(left, y); ctx.lineTo(left + width, y); ctx.stroke();
  }
  ctx.restore();
  const line = ctx.createLinearGradient(left, 0, left + width, 0);
  line.addColorStop(0, rgba(GREEN, 0)); line.addColorStop(0.5, rgba(GREEN, 0.7)); line.addColorStop(1, rgba(GREEN, 0));
  ctx.fillStyle = line;
  ctx.fillRect(left, zero - 1, width, 3);

  const segment = (x: number, y: number, colour: string, glow: string | null) => {
    ctx.save();
    roundRect(ctx, x, y, bw, SEG, 4);
    ctx.fillStyle = colour;
    if (glow) { ctx.shadowColor = glow; ctx.shadowBlur = 16; }
    ctx.fill();
    ctx.restore();
  };

  cells.slice(0, 5).forEach((cell, c) => {
    const cx = left + c * (colW + gap) + colW / 2, x = cx - bw / 2;
    const v = vals[c];
    const isBest = v !== null && v === bestVal && v > 0;

    // The unlit segments (the empty meter).
    for (let k = 0; k < upN; k++) segment(x, zero - 3 - k * STEP - SEG, "rgba(255,255,255,0.045)", null);
    for (let k = 0; k < downN; k++) segment(x, zero + 3 + k * STEP, "rgba(255,255,255,0.045)", null);

    ctx.textAlign = "center";
    if (v !== null) {
      const win = v >= 0;
      const n = Math.max(1, Math.round((Math.abs(v) * scale) / STEP));
      // The meters fill one after another while the card opens (Friday starts last but still finishes at progress 1).
      const g = easeOut(prog * 1.72 - c * 0.18);
      const lit = Math.ceil(n * g);
      const base = win ? GREEN : RED, dark = win ? "#0a2a18" : "#3a1420";
      for (let k = 0; k < lit; k++) {
        const t = n > 1 ? k / (n - 1) : 1;
        const isTop = k === lit - 1;
        const colour = isTop ? mix(base, "#ffffff", 0.5) : mix(dark, base, 0.35 + 0.65 * t);
        const y = win ? zero - 3 - k * STEP - SEG : zero + 3 + k * STEP;
        segment(x, y, colour, isTop || k >= n - 3 ? base : null);
      }
      if (g >= 1) { // the figure appears once the meter is full
        const label = win ? zero - 3 - (n - 1) * STEP - SEG - 12 : zero + 3 + (n - 1) * STEP + SEG + 34;
        ctx.fillStyle = win ? mix(GREEN, "#ffffff", 0.6) : "#ffd0d8";
        if (hideAmounts) {
          ctx.font = `700 30px ${MONO}`;
          ctx.fillText(win ? "▲" : "▼", cx, label);
        } else {
          const text = sm(v);
          let size = 28;
          ctx.font = `800 ${size}px ${MONO}`;
          while (ctx.measureText(text).width > colW - 8 && size > 16) { size -= 1; ctx.font = `800 ${size}px ${MONO}`; }
          ctx.fillText(text, cx, label);
        }
        if (isBest) star(ctx, cx, label - 50, 15, "#ffd76a");
      }
    } else if (cell?.holiday) {
      // Christmas Day (and New Year's Day) with nothing entered: its icon and name instead of the dash.
      ctx.font = `700 40px ${MONO}`;
      ctx.fillText(cell.holiday.icon, cx, zero - 52);
      ctx.fillStyle = TEXT; ctx.font = `700 24px ${MONO}`;
      ctx.fillText(cell.holiday.short, cx, zero - 16);
    } else {
      // A day with nothing logged (e.g. still to come): a quiet dash so the card does not look unfinished.
      ctx.fillStyle = "#33496e"; ctx.font = `700 36px ${MONO}`;
      ctx.fillText("—", cx, zero - 22);
    }

    // The day under its column ("MON 14"); the best day's label is lit up.
    ctx.fillStyle = isBest ? GREEN : MUTED;
    ctx.font = `600 22px ${MONO}`;
    ctx.fillText(`${DAYS[c]}${cell ? ` ${cell.day}` : ""}`, cx, 1112);
  });
}

export function drawShareCard(
  ctx: CanvasRenderingContext2D,
  m: ShareCardModel,
  opts: { hideAmounts: boolean; logo: CanvasImageSource | null; currency?: Currency; theme?: ShareThemeId; progress?: number }
) {
  const { hideAmounts, logo } = opts;
  // These shadow the module-level colours on purpose: everything below picks up the chosen theme.
  const th = SHARE_THEMES.find((t) => t.id === opts.theme) ?? SHARE_THEMES[0];
  const GREEN = th.win, ACCENT = th.accent;
  const WIN_FILL = [0.1, 0.2, 0.34, 0.55].map((t) => mix("#04100a", GREEN, t));
  const WIN_EDGE = [0.2, 0.45, 0.72, 1].map((t) => mix("#04100a", GREEN, t));
  const prog = opts.progress ?? 1;           // 0 = just opened, 1 = finished (what gets saved and shared)
  const e = easeOut(prog);
  const currency = opts.currency ?? DEFAULT_CURRENCY;
  const sm = (n: number) => signedMoney(n, currency);
  const up = m.net >= 0;
  const tone = up ? GREEN : RED;
  const M = 72; // side margin

  // Background: dark, faint blue grid paper, a soft glow at the top.
  ctx.fillStyle = "#03060d";
  ctx.fillRect(0, 0, CARD_W, CARD_H);
  ctx.strokeStyle = "rgba(59,158,255,0.05)";
  ctx.lineWidth = 1;
  for (let p = 0; p <= CARD_W; p += 40) { ctx.beginPath(); ctx.moveTo(p, 0); ctx.lineTo(p, CARD_H); ctx.stroke(); }
  for (let p = 0; p <= CARD_H; p += 40) { ctx.beginPath(); ctx.moveTo(0, p); ctx.lineTo(CARD_W, p); ctx.stroke(); }
  const glow = ctx.createRadialGradient(CARD_W / 2, 0, 0, CARD_W / 2, 0, 820);
  glow.addColorStop(0, rgba(ACCENT, 0.22));
  glow.addColorStop(1, rgba(ACCENT, 0));
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, CARD_W, CARD_H);
  // A big soft glow behind the headline number, in the colour of the result.
  const tint = ctx.createRadialGradient(CARD_W / 2, 400, 0, CARD_W / 2, 400, 560);
  tint.addColorStop(0, up ? rgba(GREEN, 0.17) : "rgba(255,77,109,0.15)");
  tint.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = tint;
  ctx.fillRect(0, 0, CARD_W, CARD_H);
  // A sprinkle of stars. The numbers come from a tiny formula, not Math.random, so the sky is the same every time.
  let seed = 7;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < 80; i++) {
    const sx = rnd() * CARD_W, sy = rnd() * CARD_H, big = rnd() > 0.88;
    ctx.fillStyle = rgba(rnd() > 0.7 ? GREEN : "#9fc4ff", 0.1 + rnd() * 0.4);
    ctx.beginPath(); ctx.arc(sx, sy, big ? 2.4 : 1.3, 0, Math.PI * 2); ctx.fill();
  }

  // Frame with bright corner brackets: blue at the top, the winning colour at the bottom.
  ctx.strokeStyle = "#16294b";
  ctx.lineWidth = 2;
  ctx.strokeRect(28, 28, CARD_W - 56, CARD_H - 56);
  ctx.lineWidth = 6;
  const L = 44;
  for (const [cx, cy, dx, dy] of [[28, 28, 1, 1], [CARD_W - 28, 28, -1, 1], [28, CARD_H - 28, 1, -1], [CARD_W - 28, CARD_H - 28, -1, -1]] as const) {
    ctx.strokeStyle = dy === 1 ? ACCENT : GREEN;
    ctx.beginPath(); ctx.moveTo(cx + dx * L, cy); ctx.lineTo(cx, cy); ctx.lineTo(cx, cy + dy * L); ctx.stroke();
  }

  // Header: logo + name on the left, the month on the right.
  if (logo) ctx.drawImage(logo, M, 80, 84, 84);
  ctx.textBaseline = "alphabetic";
  ctx.fillStyle = "#fff";
  ctx.font = `800 40px ${MONO}`;
  spaced(ctx, "DAYBOOK", M + 104, 130, 6);
  ctx.fillStyle = MUTED;
  ctx.font = `600 20px ${MONO}`;
  spaced(ctx, "TRADING JOURNAL", M + 104, 160, 5);
  ctx.fillStyle = ACCENT;
  ctx.font = `700 30px ${MONO}`;
  spaced(ctx, m.label.toUpperCase(), CARD_W - M, 134, 4, "right");

  // Hero: the month's result.
  ctx.fillStyle = MUTED;
  ctx.font = `600 26px ${MONO}`;
  ctx.textAlign = "left";
  spaced(ctx, hideAmounts ? "// WIN RATE" : "// NET P&L", M, 262, 5);
  const vibe = vibeOf(m, GREEN, ACCENT);
  if (vibe.text) chip(ctx, vibe.text, CARD_W - M, 262, vibe.colour);
  ctx.save();
  ctx.fillStyle = tone;
  ctx.shadowColor = tone;
  ctx.shadowBlur = 50;
  ctx.textAlign = "left";
  let hero: string;
  let size: number;
  // The size comes from the finished number, so the text does not jump as it counts up.
  if (hideAmounts) { hero = m.winRate === null ? "-" : `${Math.round(m.winRate * e)}%`; size = 176; }
  else { hero = sm(m.net * e); const len = sm(m.net).length; size = len <= 8 ? 176 : len <= 10 ? 148 : 118; }
  ctx.font = `800 ${size}px ${MONO}`;
  ctx.fillText(hero, M - 4, 262 + size * 0.95);
  ctx.restore();
  ctx.fillStyle = MUTED;
  ctx.font = `500 28px ${MONO}`;
  ctx.fillText(
    hideAmounts ? `${m.winDays} of ${m.tradedDays} trading days in profit` : m.commissionTaken ? "after commission" : "before commission",
    M, 262 + size * 0.95 + 54
  );

  const streak = greenStreak(m);
  if (streak >= 3) chip(ctx, `${streak}-DAY GREEN STREAK`, CARD_W - M, 262 + size * 0.95 + 54, GREEN);

  // Running-total curve.
  const cy0 = 540, cy1 = 705, cx0 = M, cx1 = CARD_W - M;
  // The line starts at zero, so even one or two trading days make a proper climb (or dip).
  // (The week card has no line: its tall day bars use that space instead.)
  const pts = m.curve.length && m.kind !== "week" ? [0, ...m.curve] : [];
  if (pts.length >= 2) {
    ctx.save();
    if (prog < 1) { ctx.beginPath(); ctx.rect(0, 0, cx0 + (cx1 - cx0) * e, CARD_H); ctx.clip(); } // the line draws in from the left
    const top = Math.max(0, ...pts), bottom = Math.min(0, ...pts), span = top - bottom || 1;
    const px = (i: number) => cx0 + (i / (pts.length - 1)) * (cx1 - cx0);
    const py = (v: number) => cy0 + ((top - v) / span) * (cy1 - cy0);
    ctx.save();
    ctx.setLineDash([10, 10]);
    ctx.strokeStyle = "#2a3441";
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(cx0, py(0)); ctx.lineTo(cx1, py(0)); ctx.stroke();
    ctx.restore();
    const trace = () => {
      ctx.beginPath();
      pts.forEach((v, i) => (i ? ctx.lineTo(px(i), py(v)) : ctx.moveTo(px(i), py(v))));
    };
    trace();
    ctx.lineTo(px(pts.length - 1), py(0)); ctx.lineTo(px(0), py(0)); ctx.closePath();
    const fade = ctx.createLinearGradient(0, cy0, 0, cy1);
    fade.addColorStop(0, up ? rgba(GREEN, 0.30) : "rgba(255,77,109,0.30)");
    fade.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = fade;
    ctx.fill();
    ctx.save();
    trace();
    ctx.strokeStyle = tone; ctx.lineWidth = 6; ctx.lineJoin = "round"; ctx.lineCap = "round";
    ctx.shadowColor = tone; ctx.shadowBlur = 24;
    ctx.stroke();
    ctx.restore();

    // A small dot on each logged day (skipped on long months, where they would crowd).
    if (pts.length <= 12) {
      ctx.save();
      ctx.fillStyle = "#03060d"; ctx.strokeStyle = tone; ctx.lineWidth = 4;
      for (let i = 1; i < pts.length - 1; i++) {
        ctx.beginPath(); ctx.arc(px(i), py(pts[i]), 8, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      }
      ctx.restore();
    }

    // The peak gets a glowing ring, and the latest point a solid dot.
    const peak = pts.indexOf(Math.max(...pts));
    if (peak > 0 && peak < pts.length - 1) {
      ctx.save();
      ctx.strokeStyle = "#fff"; ctx.lineWidth = 3;
      ctx.shadowColor = tone; ctx.shadowBlur = 30;
      ctx.beginPath(); ctx.arc(px(peak), py(pts[peak]), 16, 0, Math.PI * 2); ctx.stroke();
      ctx.restore();
    }
    if (!up) { // a down week ends in a plain dot: the rocket only flies when the week is up
      ctx.save();
      ctx.fillStyle = tone; ctx.shadowColor = tone; ctx.shadowBlur = 30;
      ctx.beginPath(); ctx.arc(px(pts.length - 1), py(pts[pts.length - 1]), 12, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }
    ctx.restore(); // the reveal clip

    // The rocket rides the head of the line: it flies along it while the card opens, then parks at the end.
    if (up) {
      const f = Math.min(1, Math.max(0, e)) * (pts.length - 1);
      const i = Math.min(pts.length - 2, Math.floor(f)), k = f - i;
      const x0 = px(i), y0 = py(pts[i]), x1 = px(i + 1), y1 = py(pts[i + 1]);
      const angle = Math.atan2(y1 - y0, x1 - x0);
      rocket(ctx, x0 + (x1 - x0) * k, y0 + (y1 - y0) * k, angle, GREEN, prog < 1 ? 0.5 + 0.5 * Math.sin(prog * 60) : 0.4);
    }
  }

  const gx = M, gw = CARD_W - 2 * M;
  if (m.kind === "week") {
    // The week card: a glowing LED-meter column for each day.
    weekBars(ctx, m.rows[0] ?? [], { left: gx, width: gw, top: 600, GREEN, hideAmounts, prog, sm });
  } else {
    // The month card keeps its calendar heat map, Monday to Friday.
    const gap = 12, colW = (gw - gap * 4) / 5;
    ctx.fillStyle = MUTED;
    ctx.font = `600 22px ${MONO}`;
    ["MON", "TUE", "WED", "THU", "FRI"].forEach((d, i) => {
      ctx.textAlign = "center";
      ctx.fillText(d, gx + i * (colW + gap) + colW / 2, 752);
    });
    const gridTop = 772, gridH = 340;
    const rowH = Math.min(64, (gridH - gap * (m.rows.length - 1)) / m.rows.length);
    m.rows.forEach((cells, r) => {
      cells.forEach((cell, c) => {
        if (!cell) return;
        const x = gx + c * (colW + gap), y = gridTop + r * (rowH + gap);
        roundRect(ctx, x, y, colW, rowH, 8);
        if (cell.value === null || cell.level === null) {
          ctx.save();
          ctx.setLineDash([6, 6]);
          ctx.strokeStyle = "#16294b"; ctx.lineWidth = 2; ctx.stroke();
          ctx.restore();
          ctx.fillStyle = "#33496e";
        } else {
          const i = cell.level - 1, win = cell.value >= 0;
          ctx.save();
          ctx.fillStyle = (win ? WIN_FILL : LOSS_FILL)[i];
          if (cell.level >= 3) { ctx.shadowColor = win ? GREEN : RED; ctx.shadowBlur = cell.level === 4 ? 22 : 12; }
          ctx.fill();
          ctx.restore();
          ctx.strokeStyle = (win ? WIN_EDGE : LOSS_EDGE)[i]; ctx.lineWidth = 2; ctx.stroke();
          ctx.fillStyle = win ? mix(GREEN, "#ffffff", 0.78) : "#ffd0d8";
        }
        ctx.textAlign = "left";
        ctx.font = `700 24px ${MONO}`;
        ctx.fillText(String(cell.day), x + 14, y + rowH / 2 + 8);
        // Christmas Day (and New Year's Day) with nothing entered gets a label, so it does not look forgotten.
        const holiday = cell.value === null && cell.holiday;
        if (holiday) {
          ctx.textAlign = "right";
          ctx.fillStyle = TEXT;
          ctx.font = `700 19px ${MONO}`;
          ctx.fillText(`${holiday.icon} ${holiday.short}`, x + colW - 14, y + rowH / 2 + 7);
        }
      });
    });
  }

  // Three headline stats, each in its own glass panel.
  const stats: [string, string, string][] = hideAmounts
    ? [
        ["GREEN DAYS", String(m.winDays), GREEN],
        ["RED DAYS", String(m.lossDays), RED],
        ["DAYS TRADED", String(m.tradedDays), TEXT],
      ]
    : [
        ["WIN RATE", m.winRate === null ? "-" : `${Math.round(m.winRate)}%`, TEXT],
        ["GREEN DAYS", `${m.winDays}/${m.tradedDays}`, GREEN],
        ["BEST DAY", m.best === null ? "-" : sm(m.best.value), m.best ? GREEN : TEXT],
      ];
  const pg = 14, pw = (gw - pg * 2) / 3, py0 = 1144, ph = 104;
  stats.forEach(([label, value, colour], i) => {
    const x = gx + i * (pw + pg);
    ctx.save();
    roundRect(ctx, x, py0, pw, ph, 16);
    ctx.fillStyle = "rgba(255,255,255,0.035)"; ctx.fill();
    ctx.strokeStyle = rgba(colour === TEXT ? ACCENT : colour, 0.4); ctx.lineWidth = 2; ctx.stroke();
    ctx.restore();
    ctx.textAlign = "left";
    ctx.fillStyle = MUTED; ctx.font = `600 20px ${MONO}`;
    spaced(ctx, label, x + 22, py0 + 36, 3);
    let vs = 46;
    ctx.font = `800 ${vs}px ${MONO}`;
    while (ctx.measureText(value).width > pw - 44 && vs > 24) { vs -= 1; ctx.font = `800 ${vs}px ${MONO}`; }
    ctx.fillStyle = colour;
    ctx.fillText(value, x + 22, py0 + 88);
  });

  // Footer: where to find Daybook, and the fact that it is invite only.
  ctx.textAlign = "left";
  ctx.font = `700 24px ${MONO}`;
  ctx.fillStyle = TEXT;
  spaced(ctx, SITE, M, 1298, 3);
  chip(ctx, "INVITE ONLY", CARD_W - M, 1298, ACCENT);
}
