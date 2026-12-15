import { DEFAULT_CURRENCY, money } from "./format";
import type { Currency } from "./format";
import type { ShareCardModel } from "./share-card";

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
  if (m.tradedDays === 0) return { text: "", colour: MUTED };
  if (m.lossDays === 0 && m.winDays > 0) return { text: "PERFECT " + (m.kind === "week" ? "WEEK" : "MONTH"), colour: GREEN };
  if (m.net >= 0 && (m.winRate ?? 0) >= 60) return { text: "SOLID " + (m.kind === "week" ? "WEEK" : "MONTH"), colour: GREEN };
  if (m.net >= 0) return { text: "IN THE GREEN", colour: GREEN };
  if (m.winDays === 0) return { text: "TOUGH " + (m.kind === "week" ? "WEEK" : "MONTH"), colour: RED };
  return { text: "COOL-DOWN", colour: ACCENT };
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
  const tint = ctx.createRadialGradient(CARD_W / 2, 470, 0, CARD_W / 2, 470, 520);
  tint.addColorStop(0, up ? rgba(GREEN, 0.10) : "rgba(255,77,109,0.10)");
  tint.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = tint;
  ctx.fillRect(0, 0, CARD_W, CARD_H);

  // Frame with bright corner brackets.
  ctx.strokeStyle = "#16294b";
  ctx.lineWidth = 2;
  ctx.strokeRect(28, 28, CARD_W - 56, CARD_H - 56);
  ctx.strokeStyle = ACCENT;
  ctx.lineWidth = 6;
  const L = 44;
  for (const [cx, cy, dx, dy] of [[28, 28, 1, 1], [CARD_W - 28, 28, -1, 1], [28, CARD_H - 28, 1, -1], [CARD_W - 28, CARD_H - 28, -1, -1]] as const) {
    ctx.beginPath(); ctx.moveTo(cx + dx * L, cy); ctx.lineTo(cx, cy); ctx.lineTo(cx, cy + dy * L); ctx.stroke();
  }

  // Header: logo + name on the left, the month on the right.
  if (logo) ctx.drawImage(logo, M, 80, 84, 84);
  ctx.textBaseline = "alphabetic";
  ctx.fillStyle = "#fff";
  ctx.font = `800 40px ${MONO}`;
  spaced(ctx, "DAYBOOK", M + 104, 136, 6);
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
  if (hideAmounts) { hero = m.winRate === null ? "-" : `${Math.round(m.winRate * e)}%`; size = 148; }
  else { hero = sm(m.net * e); size = sm(m.net).length > 10 ? 118 : 148; }
  ctx.font = `800 ${size}px ${MONO}`;
  ctx.fillText(hero, M - 4, 262 + size * 0.95);
  ctx.restore();
  ctx.fillStyle = MUTED;
  ctx.font = `500 28px ${MONO}`;
  ctx.fillText(
    hideAmounts ? `${m.winDays} of ${m.tradedDays} trading days in profit` : "after commission",
    M, 262 + size * 0.95 + 54
  );

  const streak = greenStreak(m);
  if (streak >= 3) chip(ctx, `${streak}-DAY GREEN STREAK`, CARD_W - M, 262 + size * 0.95 + 54, GREEN);

  // Running-total curve.
  const cy0 = 520, cy1 = 700, cx0 = M, cx1 = CARD_W - M;
  // The line starts at zero, so even one or two trading days make a proper climb (or dip).
  const pts = m.curve.length ? [0, ...m.curve] : [];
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

  // Calendar heat map, Monday to Friday.
  const gx = M, gw = CARD_W - 2 * M, gap = 12, colW = (gw - gap * 4) / 5;
  ctx.fillStyle = MUTED;
  ctx.font = `600 22px ${MONO}`;
  ["MON", "TUE", "WED", "THU", "FRI"].forEach((d, i) => {
    ctx.textAlign = "center";
    ctx.fillText(d, gx + i * (colW + gap) + colW / 2, 752);
  });
  const gridTop = 772, gridH = 340;
  const week = m.kind === "week";
  const rowH = week ? gridH : Math.min(64, (gridH - gap * (m.rows.length - 1)) / m.rows.length);
  m.rows.forEach((cells, r) => {
    cells.forEach((cell, c) => {
      if (!cell) return;
      const x = gx + c * (colW + gap), y0 = gridTop + r * (rowH + gap);
      // On a week card the day bars grow up from the bottom, one after another, while the card opens.
      const g = week && cell.value !== null ? easeOut(prog * 1.72 - c * 0.18) : 1; // Friday starts last but still finishes at progress 1
      const grow = prog < 1 && g < 1;
      if (grow) {
        roundRect(ctx, x, y0, colW, rowH, 8);
        ctx.save(); ctx.setLineDash([6, 6]); ctx.strokeStyle = "#16294b"; ctx.lineWidth = 2; ctx.stroke(); ctx.restore();
      }
      const y = grow ? y0 + rowH * (1 - g) : y0;
      const hh = grow ? Math.max(0, rowH * g) : rowH;
      if (grow && hh < 12) return;
      roundRect(ctx, x, y, colW, hh, 8);
      if (cell.value === null || cell.level === null) {
        ctx.save();
        ctx.setLineDash([6, 6]);
        ctx.strokeStyle = "#16294b"; ctx.lineWidth = 2; ctx.stroke();
        ctx.restore();
        ctx.fillStyle = "#33496e";
        if (week) {
          // A day with nothing logged (e.g. still to come): a quiet dash so the card does not look unfinished.
          ctx.font = `700 40px ${MONO}`;
          ctx.textAlign = "center";
          ctx.fillText("—", x + colW / 2, y + rowH / 2 + 14);
        }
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
      if (grow) return; // the numbers appear once the bar has finished growing
      ctx.textAlign = "left";
      if (!week) {
        ctx.font = `700 24px ${MONO}`;
        ctx.fillText(String(cell.day), x + 14, y + rowH / 2 + 8);
      } else {
        // A week card has room: day number on top, then the day's result (or just an arrow when amounts are hidden).
        ctx.font = `700 30px ${MONO}`;
        ctx.fillText(String(cell.day), x + 16, y + 44);
        if (cell.value !== null) {
          const win = cell.value >= 0;
          if (hideAmounts) {
            ctx.font = `700 52px ${MONO}`;
            ctx.fillText(win ? "▲" : "▼", x + 16, y + rowH - 34);
          } else {
            const text = sm(cell.value);
            let size = 28;
            ctx.font = `800 ${size}px ${MONO}`;
            while (ctx.measureText(text).width > colW - 28 && size > 16) { size -= 1; ctx.font = `800 ${size}px ${MONO}`; }
            ctx.fillText(text, x + 16, y + rowH - 30);
          }
        }
      }
    });
  });

  // Three headline stats.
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
  const sw = gw / 3;
  stats.forEach(([label, value, colour], i) => {
    const x = gx + i * sw;
    ctx.textAlign = "left";
    ctx.fillStyle = MUTED; ctx.font = `600 22px ${MONO}`;
    spaced(ctx, label, x, 1170, 3);
    ctx.fillStyle = colour; ctx.font = `800 ${value.length > 8 ? 36 : 46}px ${MONO}`;
    ctx.fillText(value, x, 1226);
  });

  // Footer.
  ctx.font = `600 22px ${MONO}`;
  ctx.fillStyle = ACCENT;
  spaced(ctx, SITE, CARD_W / 2 - 119, 1292, 3, "center");
  ctx.fillStyle = "#4a6285";
  spaced(ctx, "INVITE ONLY", CARD_W / 2 + 241, 1292, 4, "center");
}
