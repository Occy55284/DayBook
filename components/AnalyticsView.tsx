"use client";
import { useEffect, useMemo, useState } from "react";
import { addDays, formatWeekRange, fromKey, monthName, weekStart, formatDate } from "@/lib/dates";
import {
  Bar, Period, barsForPeriod, currentStreak, entriesInPeriod, runningTotal, summarise,
} from "@/lib/analytics";
import { realDays } from "@/lib/finance";
import { pacePoints } from "@/lib/target";
import { HIDEABLE_CARDS } from "@/lib/cards";
import { smoothPath } from "@/lib/curve";
import { niceTicks, paceMessage } from "@/lib/chartScale";
import PageTabs from "./PageTabs";
import { SHOW_MONEY } from "./AccountView";
import CustomiseCards, { useCardChoices } from "./CustomiseCards";
import { useData } from "./DataProvider";
import { LoadError, Skeleton } from "./LoadState";
import Money from "./Money";
import { useFmt, usePrivacy } from "./Privacy";
import CapitalCard from "./CapitalCard";
import LotCard from "./LotCard";
import TargetCard from "./TargetCard";
import ShareMonthCard from "./ShareMonthCard";

const cls = (n: number) => (n > 0 ? "pos" : n < 0 ? "neg" : "");
const shortDate = (key: string) => formatDate(fromKey(key));

const W = 340;
const H = 170;
const PAD = { top: 12, right: 8, bottom: 24, left: 8 };

// The bolder look on Analytics: a bit taller, with room on the left for the gridline amounts.
const TALL = { h: 190, top: 20, bottom: 24, left: 40, right: 8 };

// Faint lines across a chart with their amounts on the left. Amounts are left off in privacy mode.
function Grid({ ticks, y }: { ticks: number[]; y: (v: number) => number }) {
  const { moneyCompact } = useFmt();
  const { hidden } = usePrivacy();
  return (
    <g>
      {ticks.map((t) => (
        <g key={t}>
          <line x1={TALL.left} x2={W - TALL.right} y1={y(t)} y2={y(t)} stroke="#fff" strokeOpacity={t === 0 ? 0.25 : 0.08} />
          {!hidden && <text x={TALL.left - 5} y={y(t) + 3} textAnchor="end" fontSize="9" fill="var(--muted)">{t < 0 ? `-${moneyCompact(-t)}` : moneyCompact(t)}</text>}
        </g>
      ))}
    </g>
  );
}

// Chart 1: one bar per day (or per month in Year / All). Green = profit, red = loss.
// Optional extras (used on the Stats page): `showValues` writes each bar's number above it (below it for a loss),
// skipping any label that would not fit; `highlight` outlines one bar (the index of the best one).
export function BarChart({ bars, showValues = false, format, highlight, label = "Profit and loss per day", fancy = false, unit = "day" }: {
  bars: Bar[];
  showValues?: boolean;
  format?: (n: number) => string;
  highlight?: number;
  label?: string;
  fancy?: boolean; // the Analytics look: gridlines, glow, gold best bar and an average line
  unit?: "day" | "month" | "weekday"; // what one bar stands for, for the key underneath
}) {
  const { money, moneyCompact } = useFmt();
  const values = bars.map((b) => b.value ?? 0);
  const top = Math.max(0, ...values);
  const bottom = Math.min(0, ...values);
  const span = top - bottom || 1;
  // Leave room for the numbers: above the tallest bar, and below the lowest one when there are losses.
  const padTop = showValues ? 24 : PAD.top;
  const padBottom = PAD.bottom + (showValues && bottom < 0 ? 14 : 0);
  const plotH = H - padTop - padBottom;
  const ticks = niceTicks(bottom, top);
  const height = fancy ? TALL.h : H;
  const left = fancy ? TALL.left : PAD.left;
  const startY = fancy ? TALL.top : padTop;
  // Room under a losing bar for its number, when numbers are written on.
  const tallH = TALL.h - TALL.top - TALL.bottom - (showValues && bottom < 0 ? 14 : 0);
  const y = fancy
    ? (v: number) => startY + ((ticks[ticks.length - 1] - v) / (ticks[ticks.length - 1] - ticks[0])) * tallH
    : (v: number) => padTop + ((top - v) / span) * plotH;
  // The gold bar: the one asked for, otherwise the biggest. Never a losing one.
  const pick = highlight ?? values.indexOf(top);
  const best = fancy && (values[pick] ?? 0) > 0 ? pick : -1;
  const logged = bars.flatMap((b) => (b.value === null ? [] : [b.value]));
  const average = logged.length ? logged.reduce((sum, v) => sum + v, 0) / logged.length : 0;
  // No average line when the numbers are written on (those bars are already averages or percentages).
  const showAverage = fancy && !showValues && logged.length > 1;
  const slot = (W - left - PAD.right) / bars.length;
  const barW = Math.min(slot * 0.7, 28);
  const labelEvery = Math.ceil(bars.length / 8);
  const text = (n: number) => (format ? format(n) : String(Math.round(n * 100) / 100));

  const chart = (
    <svg viewBox={`0 0 ${W} ${height}`} role="img" aria-label={label} className={fancy ? "chart chart-fancy" : "chart"}>
      <defs>
        <linearGradient id="bar-green" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#7dffb0" />
          <stop offset="100%" stopColor="#1fbf63" />
        </linearGradient>
        <linearGradient id="bar-red" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#ff4d6d" />
          <stop offset="100%" stopColor="#b3203d" />
        </linearGradient>
        <linearGradient id="bar-gold" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#ffd966" />
          <stop offset="100%" stopColor="#e8970c" />
        </linearGradient>
      </defs>
      {fancy
        ? <Grid ticks={ticks} y={y} />
        : <line x1={PAD.left} x2={W - PAD.right} y1={y(0)} y2={y(0)} stroke="#2f4670" strokeWidth="1" />}
      {/* A faint track behind each bar. Drawn as a line so it is never mistaken for a day's bar. */}
      {fancy && bars.map((_, i) => (
        <line key={i} x1={left + slot * i + slot / 2} x2={left + slot * i + slot / 2} y1={startY + barW / 2} y2={startY + tallH - barW / 2}
          stroke="#fff" strokeOpacity="0.05" strokeWidth={barW} strokeLinecap="round" />
      ))}
      {bars.map((b, i) => {
        const cx = left + slot * i + slot / 2;
        const valueText = showValues && b.value !== null ? text(b.value) : null;
        const fits = valueText !== null && valueText.length * 6 <= slot; // about 6px a character at this size
        return (
          <g key={i}>
            {b.value !== null && (
              <rect
                x={cx - barW / 2}
                y={Math.min(y(b.value), y(0))}
                width={barW}
                height={Math.max(Math.abs(y(b.value) - y(0)), 2)}
                rx={fancy ? Math.min(barW / 2, 8) : 4}
                className={`chart-bar ${b.value >= 0 ? "bar-up" : "bar-down"}${i === best ? " bar-best" : ""}`}
                style={{ animationDelay: `${Math.min(i * 30, 600)}ms` }}
                fill={i === best ? "url(#bar-gold)" : b.value >= 0 ? "url(#bar-green)" : "url(#bar-red)"}
                stroke={!fancy && highlight === i ? "var(--accent)" : "none"}
                strokeWidth={!fancy && highlight === i ? 2.5 : 0}
              />
            )}
            {fits && b.value !== null && (
              <text
                x={cx}
                y={b.value >= 0 ? y(b.value) - 6 : y(b.value) + 14}
                textAnchor="middle"
                fontSize="10"
                fontWeight={highlight === i ? 700 : 500}
                fill={i === best ? "#fbbf24" : "var(--text)"}
              >
                {i === best ? `★ ${valueText}` : valueText}
              </text>
            )}
            {i % labelEvery === 0 && (
              <text x={cx} y={height - 6} textAnchor="middle" fontSize="11" fill="var(--muted)">{b.label}</text>
            )}
          </g>
        );
      })}
      {showAverage && (
        <line x1={left} x2={W - PAD.right} y1={y(average)} y2={y(average)} stroke="#7cc4ff" strokeDasharray="3 3" />
      )}
      {best >= 0 && !showValues && (
        <text x={Math.min(Math.max(left + slot * best + slot / 2, left + 24), W - 26)} y={y(values[best]) - 6} textAnchor="middle" fontSize="10" fontWeight="700" fill="#fbbf24">
          {`★ ${moneyCompact(Math.round(values[best]))}`}
        </text>
      )}
    </svg>
  );
  if (!fancy) return chart;
  return (
    <>
      {chart}
      <div className="chart-key">
        {showAverage && <span className="key-avg">{`┄ average ${unit} ${money(average)}`}</span>}
        {best >= 0 && <span className="key-gold">{`★ best ${unit}`}</span>}
      </div>
    </>
  );
}

// The pulsing dot at the end of a running-total line ("you are here"). The ring is pure decoration.
function LiveDot({ cx, cy, colour }: { cx: number; cy: number; colour: string }) {
  return (
    <g style={{ color: colour }}>
      <circle className="eq-ring" cx={cx} cy={cy} r="4" fill="none" stroke="currentColor" strokeWidth="1.5" />
      <circle className="eq-dot" cx={cx} cy={cy} r="4.5" fill="currentColor" />
    </g>
  );
}

// Colours shared by both running-total charts: a line that fades from blue to green (red if you are down).
function LineDefs({ id, up }: { id: string; up: boolean }) {
  const end = up ? "var(--green)" : "var(--red)";
  return (
    <defs>
      <linearGradient id={`${id}-fill`} x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stopColor={end} stopOpacity="0.5" />
        <stop offset="100%" stopColor={end} stopOpacity="0" />
      </linearGradient>
      <linearGradient id={`${id}-stroke`} gradientUnits="userSpaceOnUse" x1={TALL.left} x2={W} y1="0" y2="0">
        <stop offset="0%" stopColor={up ? "var(--accent)" : end} />
        <stop offset="100%" stopColor={end} />
      </linearGradient>
    </defs>
  );
}

// Chart 2: running total. Goes up when you profit, down when you lose.
function EquityChart({ points }: { points: { key: string; value: number }[] }) {
  if (points.length < 2) {
    return <p className="soon" style={{ margin: "24px 0" }}>Log at least 2 days to see your running total.</p>;
  }
  const values = points.map((p) => p.value);
  const ticks = niceTicks(Math.min(...values), Math.max(...values));
  const top = ticks[ticks.length - 1];
  const x = (i: number) => TALL.left + (i / (points.length - 1)) * (W - TALL.left - TALL.right);
  const y = (v: number) => TALL.top + ((top - v) / (top - ticks[0])) * (TALL.h - TALL.top - TALL.bottom);
  const line = smoothPath(points.map((p, i) => ({ x: x(i), y: y(p.value) })));
  const last = points[points.length - 1];
  const colour = last.value >= 0 ? "var(--green)" : "var(--red)";
  const area = `${line} L${x(points.length - 1).toFixed(1)},${y(0).toFixed(1)} L${x(0).toFixed(1)},${y(0).toFixed(1)} Z`;

  return (
    <svg key={`${points.length}-${last.key}-${last.value}`} viewBox={`0 0 ${W} ${TALL.h}`} role="img" aria-label="Running total" className="chart">
      <LineDefs id="eqfade" up={last.value >= 0} />
      <Grid ticks={ticks} y={y} />
      <path className="eq-area" d={area} fill="url(#eqfade-fill)" />
      <path className="eq-line" pathLength={1} style={{ color: colour }} d={line} fill="none" stroke="url(#eqfade-stroke)" strokeWidth="3.5" strokeLinejoin="round" strokeLinecap="round" />
      <LiveDot cx={x(points.length - 1)} cy={y(last.value)} colour={colour} />
      <text x={TALL.left} y={TALL.h - 6} fontSize="11" fill="var(--muted)">{shortDate(points[0].key)}</text>
      <text x={W - TALL.right} y={TALL.h - 6} textAnchor="end" fontSize="11" fill="var(--muted)">{shortDate(last.key)}</text>
    </svg>
  );
}

// Chart 2b: the same running total, laid out across the whole month's trading days, with a dashed
// "pace" line rising steadily from £0 to your target. Above the dashed line = ahead of pace.
export function TargetEquityChart({ points, target, year, month }: {
  points: { key: string; value: number }[]; target: number; year: number; month: number;
}) {
  const { money, moneyCompact } = useFmt();
  const pts = pacePoints(points, year, month);
  const values = pts.map((p) => p.y);
  const ticks = niceTicks(Math.min(...values), Math.max(target, ...values));
  const top = ticks[ticks.length - 1];
  const x = (f: number) => TALL.left + f * (W - TALL.left - TALL.right);
  const y = (v: number) => TALL.top + ((top - v) / (top - ticks[0])) * (TALL.h - TALL.top - TALL.bottom);
  const last = pts[pts.length - 1];
  const colour = last.y >= 0 ? "var(--green)" : "var(--red)";
  const line = smoothPath(pts.map((p) => ({ x: x(p.x), y: y(p.y) })));
  const area = `${line} L${x(last.x).toFixed(1)},${y(0).toFixed(1)} L${x(0).toFixed(1)},${y(0).toFixed(1)} Z`;
  const first = new Date(year, month, 1);
  const end = new Date(year, month + 1, 0);
  const monthOver = new Date() >= new Date(year, month + 1, 1);
  const pace = paceMessage(last.y, target, monthOver ? 1 : last.x);

  return (
    <>
    <svg key={`${pts.length}-${last.x}-${last.y}`} viewBox={`0 0 ${W} ${TALL.h}`} role="img" aria-label="Running total against the pace needed for your monthly target" className="chart">
      <LineDefs id="eqfade2" up={last.y >= 0} />
      <Grid ticks={ticks} y={y} />
      <path className="eq-area" d={area} fill="url(#eqfade2-fill)" />
      <line x1={x(0)} y1={y(0)} x2={x(1)} y2={y(target)} stroke="#fbbf24" strokeWidth="1.8" strokeDasharray="5 4" strokeOpacity="0.9" />
      <circle cx={x(1)} cy={y(target)} r="3.5" fill="#fbbf24" />
      <path className="eq-line" pathLength={1} style={{ color: colour }} d={line} fill="none" stroke="url(#eqfade2-stroke)" strokeWidth="3.5" strokeLinejoin="round" strokeLinecap="round" />
      <LiveDot cx={x(last.x)} cy={y(last.y)} colour={colour} />
      <text x={TALL.left} y={TALL.h - 6} fontSize="11" fill="var(--muted)">{formatDate(first)}</text>
      <text x={W - TALL.right} y={TALL.h - 6} textAnchor="end" fontSize="11" fill="var(--muted)">{formatDate(end)}</text>
    </svg>
    <div className="chart-key">
      <span className="key-gold">{`┄ pace to ${moneyCompact(target)} target`}</span>
      <b className={pace.kind === "behind" ? "pace behind" : "pace"}>
        {`${pace.kind === "behind" ? "▼" : "▲"} ${money(pace.amount)} ${{ over: "over target", ahead: "ahead of pace", behind: "behind pace" }[pace.kind]}`}
      </b>
    </div>
    </>
  );
}

const MONEY_CARDS = HIDEABLE_CARDS.filter((c) => c.id === "capital" || c.id === "lot");
const RESULT_CARDS = HIDEABLE_CARDS.filter((c) => c.id !== "capital" && c.id !== "lot");

export default function AnalyticsView() {
  const { trades, commissions, settings, ready, failed, error, reload } = useData();
  const { show } = useCardChoices();
  const { money } = useFmt();
  const [mode, setMode] = useState<Period>("month");
  const [tab, setTab] = useState<"results" | "money">("results");
  // The "add your starting balance" link at the top of the screen goes straight to My money.
  useEffect(() => {
    const showMoney = () => setTab("money");
    if (window.location.hash === "#money") showMoney();
    window.addEventListener(SHOW_MONEY, showMoney);
    return () => window.removeEventListener(SHOW_MONEY, showMoney);
  }, []);
  // Start on this week (at the weekend, the week that just ended).
  const [anchor, setAnchor] = useState<Date>(() => new Date());
  const year = anchor.getFullYear();
  const month = anchor.getMonth();

  function step(dir: number) {
    if (mode === "week") setAnchor(addDays(anchor, 7 * dir));
    else if (mode === "month") setAnchor(new Date(year, month + dir, 1));
    else if (mode === "year") setAnchor(new Date(year + dir, 0, 1));
  }

  const entries = useMemo(() => entriesInPeriod(trades, mode, anchor), [trades, mode, anchor]);
  const summary = useMemo(() => summarise(entries), [entries]);
  // Commission paid in this period, and the running total AFTER commission.
  const commTotal = useMemo(
    () => entriesInPeriod(commissions, mode, anchor).reduce((s, e) => s + e.value, 0),
    [commissions, mode, anchor]
  );
  const realNet = summary.net - commTotal;
  const curve = useMemo(
    () => runningTotal(entriesInPeriod(realDays(trades, commissions), mode, anchor)),
    [trades, commissions, mode, anchor]
  );
  const bars = useMemo(() => barsForPeriod(trades, mode, anchor), [trades, mode, anchor]);
  const streak = useMemo(() => currentStreak(trades), [trades]);

  // Wait for your real numbers before showing any totals (no flash of £0.00).
  if (failed) return <LoadError message={error} onRetry={reload} />;
  if (!ready) return <Skeleton />;

  // show("streak") (from useCardChoices) is true when that card should appear.
  const heading =
    mode === "week" ? formatWeekRange(weekStart(anchor))
    : mode === "month" ? `${monthName(month)} ${year}`
    : mode === "year" ? String(year) : "All time";

  const barTitle = mode === "year" || mode === "all" ? "Profit & loss by month" : "Daily profit & loss";

  return (
    <>
      <PageTabs label="Analytics section" value={tab} onChange={setTab}
        tabs={[{ id: "results", label: "Results" }, { id: "money", label: "My money" }]} />

      {tab === "money" ? (
        <>
          {error && <p className="neg" role="alert">{error}</p>}
          <CustomiseCards cards={MONEY_CARDS} />
          {show("capital") && <CapitalCard />}
          {show("lot") && <LotCard />}
          {!show("capital") && !show("lot") && <p className="soon">Both cards are hidden. Tap Customise to show them.</p>}
        </>
      ) : (
        <>
      <div className="seg">
        {(["week", "month", "year", "all"] as Period[]).map((m) => (
          <button key={m} className={mode === m ? "on" : ""} aria-pressed={mode === m} onClick={() => setMode(m)}>
            {m[0].toUpperCase() + m.slice(1)}
          </button>
        ))}
      </div>

      <div className="nav">
        {mode === "all" ? <span style={{ width: 40 }} /> : <button onClick={() => step(-1)} aria-label="Previous">‹</button>}
        <span>{heading}</span>
        {mode === "all" ? <span style={{ width: 40 }} /> : <button onClick={() => step(1)} aria-label="Next">›</button>}
      </div>

      {error && <p className="neg" role="alert">{error}</p>}

      <CustomiseCards cards={RESULT_CARDS} alwaysShown="Net P&L" />

      <div className="card" style={{ marginBottom: 12 }}>
        <div className="label">Net P&amp;L</div>
        <div className={`big ${cls(realNet)}`}><Money value={realNet} /></div>
        {commTotal > 0 && (
          <div className="label sub" style={{ fontSize: 14, marginTop: 4 }}>
            After {money(commTotal)} commission (trades {money(summary.net)})
          </div>
        )}
        <div className="label sub" style={{ fontSize: 14, marginTop: 4 }}>
          {summary.days} {summary.days === 1 ? "day" : "days"} logged
        </div>
      </div>

      {show("target") && mode === "month" && <TargetCard net={realNet} year={year} month={month} />}

      {show("share") && (mode === "month" || mode === "week") && <ShareMonthCard mode={mode} anchor={anchor} />}

      {entries.length === 0 ? (
        <p className="soon">No trades in this period yet.</p>
      ) : (
        <>
          {(show("best-day") || show("worst-day") || show("average-day") || show("streak")) && (
          <div className="row2 tiles">
            {show("best-day") && <div className="card">
              <div className="label">Best day</div>
              <div className="tile pos">{money(summary.best!.value)}</div>
              <small>{shortDate(summary.best!.key)}</small>
            </div>}
            {show("worst-day") && <div className="card">
              <div className="label">Worst day</div>
              <div className={`tile ${cls(summary.worst!.value)}`}>{money(summary.worst!.value)}</div>
              <small>{shortDate(summary.worst!.key)}</small>
            </div>}
            {show("average-day") && <div className="card">
              <div className="label">Average day</div>
              <div className={`tile ${cls(summary.average)}`}>{money(summary.average)}</div>
              <small>per logged day</small>
            </div>}
            {show("streak") && <div className="card">
              <div className="label">Streak</div>
              <div className={`tile ${streak?.kind === "loss" ? "neg" : "pos"}`}>
                {streak ? `${streak.length} ${streak.kind === "win" ? "win" : "loss"}${streak.length === 1 ? "" : streak.kind === "win" ? "s" : "es"}` : "–"}
              </div>
              <small>latest run, all time</small>
            </div>}
          </div>
          )}

          {show("daily-chart") && <div className="card chart-card" style={{ marginBottom: 12 }}>
            <div className="chart-head">
              <div>
                <div className="label">{barTitle}</div>
                <small className="chart-sub">
                  {mode === "year" || mode === "all" ? "Green is profit, red is a loss" : "One bar per day. Green is profit, red is a loss"}
                </small>
              </div>
              {summary.best && (
                <div className="chart-stat">
                  <span className={`chart-num ${cls(summary.best.value)}`}>{money(summary.best.value)}</span>
                  <small>best day</small>
                </div>
              )}
            </div>
            <BarChart bars={bars} fancy unit={mode === "year" || mode === "all" ? "month" : "day"} />
          </div>}

          {show("running-total") && <div className="card chart-card">
            <div className="chart-head">
              <div>
                <div className="label">Running total</div>
                <small className="chart-sub">Your profit building up, after commission</small>
              </div>
              <div className="chart-stat">
                <span className={`chart-num ${cls(realNet)}`}>{money(realNet)}</span>
                <small>so far</small>
              </div>
            </div>
            {mode === "month" && settings.monthlyTarget !== null ? (
              <>
                <TargetEquityChart points={curve} target={settings.monthlyTarget} year={year} month={month} />
                <p className="amount-hint muted" style={{ marginTop: 4 }}>
                  The dashed line is the steady pace to reach your target by the end of the month. Above it means you are ahead.
                </p>
              </>
            ) : (
              <EquityChart points={curve} />
            )}
          </div>}
        </>
      )}
        </>
      )}
    </>
  );
}
