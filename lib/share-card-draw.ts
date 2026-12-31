import { DEFAULT_CURRENCY, money } from "./format";
import type { Currency } from "./format";
import type { ShareCardModel, ShareCell } from "./share-card";

// Paints the shareable card onto a canvas (a 1080 x 1350 picture, the 4:5 shape social apps like).
// There are two cards:
//   results (the normal one): a big green-days score over the week or month. No sales message.
//   invite  (owner only):     what Daybook is, the week or month as an example, and how to get an invite.
// `hideAmounts` leaves every money figure off the card.
export const CARD_W = 1080;
export const CARD_H = 1350;

// Everything below is laid out on a 360 x 450 page, then drawn three times bigger.
const SCALE = 3;
const W = CARD_W / SCALE;
const H = CARD_H / SCALE;

const RED = "#ff6079";
const BLUE = "#3b9eff";
const MUTED = "#b4c6e2";
const TEXT = "#dbe9ff";
// Where people can find Daybook (shown on the card).
const SITE = "occy-daybook-app.vercel.app";
const MONO = '"JetBrains Mono Variable", ui-monospace, "SF Mono", monospace';

// Colour themes for the card. `win` is the colour of profit; `accent` is the date and the invite button.
// Losses stay red in every theme, so a bad day always looks like a bad day.
export type ShareThemeId = "neon" | "cyber" | "gold" | "violet";
export const SHARE_THEMES: { id: ShareThemeId; name: string; win: string; accent: string }[] = [
  { id: "neon", name: "Neon", win: "#3dff8b", accent: BLUE },
  { id: "cyber", name: "Cyber", win: "#38e8ff", accent: BLUE },
  { id: "gold", name: "Gold", win: "#ffc83d", accent: "#ff9d2e" },
  { id: "violet", name: "Violet", win: "#c58bff", accent: "#8b6bff" },
];

const rgba = (hex: string, a: number) => `rgba(${parseInt(hex.slice(1, 3), 16)},${parseInt(hex.slice(3, 5), 16)},${parseInt(hex.slice(5, 7), 16)},${a})`;
const easeOut = (t: number) => 1 - Math.pow(1 - Math.min(1, Math.max(0, t)), 3);
const signedMoney = (n: number, currency: Currency) => `${n >= 0 ? "+" : "-"}${money(Math.abs(n), currency)}`;
const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;

type Ctx = CanvasRenderingContext2D;
type Options = { hideAmounts: boolean; logo: CanvasImageSource | null; currency?: Currency; theme?: ShareThemeId; progress?: number; invite?: boolean };

// Text whose size shrinks until it fits `maxWidth`.
function write(ctx: Ctx, text: string, x: number, y: number, o: { size: number; colour: string; weight?: number; align?: CanvasTextAlign; maxWidth?: number; gap?: number }) {
  const { colour, weight = 600, align = "center", maxWidth = W - 40, gap = 0 } = o;
  let size = o.size;
  const width = () => ctx.measureText(text).width + gap * (text.length - 1);
  ctx.font = `${weight} ${size}px ${MONO}`;
  while (width() > maxWidth && size > 6) ctx.font = `${weight} ${--size}px ${MONO}`;
  ctx.fillStyle = colour;
  if (!gap) { ctx.textAlign = align; ctx.fillText(text, x, y); return; }
  // Canvas has no letter-spacing everywhere, so place each letter ourselves.
  let cx = align === "left" ? x : align === "right" ? x - width() : x - width() / 2;
  ctx.textAlign = "left";
  for (const c of text) { ctx.fillText(c, cx, y); cx += ctx.measureText(c).width + gap; }
}

function roundRect(ctx: Ctx, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

// A floating glass panel: soft shadow, see-through fill and a bright top edge.
function glass(ctx: Ctx, x: number, y: number, w: number, h: number) {
  ctx.save();
  roundRect(ctx, x, y, w, h, 22);
  ctx.shadowColor = "rgba(0,0,0,0.75)"; ctx.shadowBlur = 28 * SCALE; ctx.shadowOffsetY = 14 * SCALE;
  ctx.fillStyle = "#111a2e"; // solid base, so the shadow is cast; the sheen goes on top
  ctx.fill();
  ctx.shadowColor = "transparent";
  const sheen = ctx.createLinearGradient(x, y, x + w, y + h);
  sheen.addColorStop(0, "rgba(255,255,255,0.11)"); sheen.addColorStop(0.55, "rgba(255,255,255,0.02)"); sheen.addColorStop(1, "rgba(255,255,255,0.06)");
  ctx.fillStyle = sheen; ctx.fill();
  const edge = ctx.createLinearGradient(x, y, x, y + h);
  edge.addColorStop(0, "rgba(255,255,255,0.42)"); edge.addColorStop(0.4, "rgba(255,255,255,0.14)"); edge.addColorStop(1, "rgba(255,255,255,0.1)");
  ctx.strokeStyle = edge; ctx.lineWidth = 1; ctx.stroke();
  ctx.restore();
}

// Week: one tile per day, Monday to Friday.
function weekTiles(ctx: Ctx, cells: (ShareCell | null)[], x: number, y: number, w: number, h: number, win: string, amount: (v: number) => string | null) {
  const gap = 7, tw = (w - gap * 4) / 5;
  ["MON", "TUE", "WED", "THU", "FRI"].forEach((name, i) => {
    const cell = cells[i];
    const v = cell?.value ?? null;
    const tx = x + i * (tw + gap), mid = tx + tw / 2;
    const colour = v === null ? null : v >= 0 ? win : RED;
    roundRect(ctx, tx, y, tw, h, 13);
    ctx.fillStyle = colour ? rgba(colour, 0.2) : "rgba(255,255,255,0.03)"; ctx.fill();
    ctx.strokeStyle = "rgba(255,255,255,0.14)"; ctx.lineWidth = 1; ctx.stroke();
    const mark = v === null ? cell?.holiday?.icon ?? "—" : v >= 0 ? "▲" : "▼";
    write(ctx, mark, mid, y + h * 0.4, { size: 18, colour: colour ?? TEXT, maxWidth: tw });
    write(ctx, name, mid, y + h * 0.65, { size: 10, colour: MUTED, maxWidth: tw });
    const figure = v === null ? null : amount(v);
    if (figure) write(ctx, figure, mid, y + h * 0.87, { size: 10, colour: TEXT, weight: 800, maxWidth: tw - 4 });
  });
}

// Month: the Monday to Friday calendar as coloured blocks.
function monthBlocks(ctx: Ctx, rows: (ShareCell | null)[][], x: number, y: number, w: number, h: number, win: string) {
  const gap = 5, cw = (w - gap * 4) / 5, rh = (h - gap * (rows.length - 1)) / rows.length;
  rows.forEach((cells, r) => {
    cells.forEach((cell, c) => {
      if (!cell) return;
      const bx = x + c * (cw + gap), by = y + r * (rh + gap);
      roundRect(ctx, bx, by, cw, rh, 6);
      ctx.fillStyle = cell.value === null ? "rgba(255,255,255,0.07)" : rgba(cell.value >= 0 ? win : RED, 0.65);
      ctx.fill();
      if (cell.value === null && cell.holiday) write(ctx, cell.holiday.icon, bx + cw / 2, by + rh / 2 + 4, { size: 11, colour: TEXT, maxWidth: cw });
    });
  });
}

export function drawShareCard(ctx: Ctx, m: ShareCardModel, opts: Options) {
  const { hideAmounts, logo, invite = false } = opts;
  const theme = SHARE_THEMES.find((t) => t.id === opts.theme) ?? SHARE_THEMES[0];
  const currency = opts.currency ?? DEFAULT_CURRENCY;
  const appear = easeOut(opts.progress ?? 1); // 0 = just opened, 1 = finished (what gets saved and shared)
  const week = m.kind === "week";
  const rate = m.winRate === null ? "-" : `${Math.round(m.winRate)}%`;
  const total = hideAmounts ? null : `${signedMoney(m.net, currency)} ${m.commissionTaken ? "after" : "before"} commission`;
  const amount = (v: number) => (hideAmounts ? null : signedMoney(v, currency));

  ctx.save();
  ctx.scale(SCALE, SCALE);
  ctx.textBaseline = "alphabetic";

  // Background: deep navy with blue and violet light, as in the app.
  ctx.fillStyle = "#050a16";
  ctx.fillRect(0, 0, W, H);
  for (const [gx, gy, r, colour] of [[W, 22, 260, "rgba(59,158,255,0.34)"], [0, H * 0.85, 260, "rgba(130,80,255,0.3)"]] as const) {
    const light = ctx.createRadialGradient(gx, gy, 0, gx, gy, r);
    light.addColorStop(0, colour); light.addColorStop(1, "rgba(5,10,22,0)");
    ctx.fillStyle = light;
    ctx.fillRect(0, 0, W, H);
  }

  if (logo) ctx.drawImage(logo, 20, 20, 30, 30);
  write(ctx, "DAYBOOK", 58, 40, { size: 14, colour: "#fff", weight: 800, align: "left", gap: 2 });
  write(ctx, m.label.toUpperCase(), W - 20, 40, { size: 11, colour: theme.accent, weight: 700, align: "right", maxWidth: 190, gap: 1.5 });

  // Everything under the header fades and rises into place.
  ctx.globalAlpha = appear;
  ctx.translate(0, (1 - appear) * 16);

  const picture = (x: number, y: number, w: number, h: number) =>
    week ? weekTiles(ctx, m.rows[0] ?? [], x, y, w, h, theme.win, amount) : monthBlocks(ctx, m.rows, x, y, w, h, theme.win);

  if (invite) {
    write(ctx, "Every trading day,", W / 2, 88, { size: 25, colour: "#fff", weight: 800 });
    write(ctx, "written down.", W / 2, 118, { size: 25, colour: "#fff", weight: 800 });
    write(ctx, "Your calendar, your totals, your patterns.", W / 2, 144, { size: 11.5, colour: MUTED, weight: 500 });

    const ph = week ? 150 : 172, py = 166 + (188 - ph) / 2;
    ctx.save();
    ctx.translate(W / 2, py + ph / 2);
    ctx.rotate((-2 * Math.PI) / 180);
    ctx.translate(-W / 2, -(py + ph / 2));
    glass(ctx, 22, py, W - 44, ph);
    picture(36, py + 14, W - 72, ph - 54);
    const line = py + ph - 16;
    write(ctx, `${m.winDays} green`, 36, line, { size: 12, colour: theme.win, weight: 700, align: "left", maxWidth: 90 });
    write(ctx, `${m.lossDays} red`, W / 2, line, { size: 12, colour: RED, weight: 700, maxWidth: 80 });
    write(ctx, `${rate} win rate`, W - 36, line, { size: 12, colour: "#fff", weight: 700, align: "right", maxWidth: 110 });
    ctx.restore();

    if (total) write(ctx, total, W / 2, 370, { size: 13, colour: TEXT, weight: 700 });
    ctx.save();
    roundRect(ctx, 28, 382, W - 56, 38, 19);
    ctx.shadowColor = rgba(theme.accent, 0.55); ctx.shadowBlur = 18 * SCALE; ctx.shadowOffsetY = 8 * SCALE;
    ctx.fillStyle = theme.accent; ctx.fill();
    ctx.restore();
    write(ctx, "Message me for an invite", W / 2, 406, { size: 13, colour: "#031328", weight: 800, maxWidth: W - 80 });
  } else {
    const score = m.winDays >= m.lossDays ? theme.win : RED;
    glass(ctx, 20, 64, W - 40, 142);
    write(ctx, week ? "MY WEEK" : "MY MONTH", W / 2, 90, { size: 12, colour: MUTED, weight: 700, gap: 2 });
    // "3" big and "/4" smaller, centred together.
    const big = String(m.winDays), small = `/${m.tradedDays}`;
    ctx.font = `800 82px ${MONO}`;
    const bw = ctx.measureText(big).width;
    ctx.font = `800 38px ${MONO}`;
    const left = (W - bw - ctx.measureText(small).width) / 2;
    ctx.save();
    ctx.shadowColor = rgba(score, 0.55); ctx.shadowBlur = 26 * SCALE;
    write(ctx, big, left, 170, { size: 82, colour: score, weight: 800, align: "left" });
    ctx.restore();
    write(ctx, small, left + bw, 170, { size: 38, colour: rgba(score, 0.6), weight: 800, align: "left" });
    write(ctx, "GREEN DAYS", W / 2, 193, { size: 12, colour: score, weight: 700, gap: 2 });

    write(ctx, `${plural(m.lossDays, "red day")} · ${rate} win rate`, W / 2, 232, { size: 13, colour: TEXT });
    glass(ctx, 20, 246, W - 40, 138);
    picture(34, 260, W - 68, 110);
    if (total) write(ctx, total, W / 2, 406, { size: 13, colour: TEXT, weight: 700 });
  }

  write(ctx, SITE, W / 2, 438, { size: 10.5, colour: MUTED, gap: 1 });
  ctx.restore();
}
