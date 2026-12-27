"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { TRADING_DAYS, addDays, commissionSunday, formatWeekRange, fromKey, monthGrid, monthName, toKey, weekDays, weekStart, formatDate } from "@/lib/dates";
import { lastLotBefore, lotText, suggestedCommission, weekNetBeforeSunday } from "@/lib/finance";
import { accountBalance, pctText } from "@/lib/capital";
import { balanceBefore, capitalOn, commissionPreview, dayPreview } from "@/lib/balance";
import { lotStep } from "@/lib/lots";
import { PREVIOUS_LABEL, periodNet, previousAnchor, runningSeries } from "@/lib/period";
import Sparkline from "./Sparkline";
import { STREAK_MIN, commissionShare, periodVibe, weekSummary, winStreakAt } from "@/lib/week";
import { heatLevel, maxAbsOf } from "@/lib/heat";
import Money from "./Money";
import { useCurrencySymbol, useFmt, usePrivacy } from "./Privacy";
import BubbleView from "./BubbleView";
import PeriodHero from "./PeriodHero";
import type { BubbleItem } from "./BubbleView";
import TargetCard from "./TargetCard";
import { useData } from "./DataProvider";
import { holidayOn } from "@/lib/holidays";
import { NOTE_MAX } from "@/lib/store";
import { LoadError, Skeleton } from "./LoadState";

type Mode = "week" | "month" | "year" | "all";
type DayMap = Record<string, number>;
// What the pop-up is editing: a trading day (profit + lot size) or a Sunday's commission.
type Editing = { key: string; kind: "day" | "commission" } | null;
// win / loss / flat (exactly 0) / none (nothing entered): what a result dot shows.
const resultState = (v: number | undefined): "win" | "loss" | "flat" | "none" => (v === undefined ? "none" : v > 0 ? "win" : v < 0 ? "loss" : "flat");
const cls = (n: number | undefined) => (n === undefined ? "" : n >= 0 ? "pos" : "neg");
const LOT_CHOICES = [0.01, 0.02, 0.03, 0.04, 0.05];
const shortDate = (key: string) => formatDate(fromKey(key));

// Sum of all values whose date key starts with `prefix` (e.g. "2026-11").
function sumPrefix(map: DayMap, prefix: string) {
  return Object.entries(map).reduce((s, [k, v]) => (k.startsWith(prefix) ? s + v : s), 0);
}

export default function CalendarView() {
  const { trades, lots, balances, notes, commissions, capital, settings, setDay, setCommission, addCapital, ready, failed, error, reload } = useData();
  const { money, signed } = useFmt();
  const symbol = useCurrencySymbol();
  const privacy = usePrivacy();
  const today = new Date();
  const [mode, setMode] = useState<Mode>("week");
  // Start on this week (at the weekend that is the week that just ended, so you can add its commission).
  const [anchor, setAnchor] = useState<Date>(() => new Date());
  const [editing, setEditing] = useState<Editing>(null);
  // Month view can show the grid of day squares or floating bubbles; the choice is remembered.
  const [monthView, setMonthView] = useState<"grid" | "bubbles">("grid");
  useEffect(() => {
    try { if (localStorage.getItem("daybook-month-view") === "bubbles") setMonthView("bubbles"); } catch { /* storage blocked: keep the grid */ }
  }, []);
  function chooseMonthView(v: "grid" | "bubbles") {
    setMonthView(v);
    try { localStorage.setItem("daybook-month-view", v); } catch { /* ignore */ }
  }
  // The Week view can be the list of days or bubbles; remembered separately from the Month choice.
  const [weekView, setWeekView] = useState<"list" | "bubbles">("list");
  useEffect(() => {
    try { if (localStorage.getItem("daybook-week-view") === "bubbles") setWeekView("bubbles"); } catch { /* keep the list */ }
  }, []);
  function chooseWeekView(v: "list" | "bubbles") {
    setWeekView(v);
    try { localStorage.setItem("daybook-week-view", v); } catch { /* ignore */ }
  }
  // The pop-up can take the day's profit or loss directly, or the broker's closing balance (profit is then worked out).
  // The choice is remembered on this device.
  const [entryMode, setEntryMode] = useState<"pnl" | "balance">("pnl");
  const [balanceText, setBalanceText] = useState("");
  const [saveProblem, setSaveProblem] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  function rememberEntryMode(m: "pnl" | "balance") {
    try { localStorage.setItem("daybook-entry-mode", m); } catch { /* ignore */ }
  }
  function chooseEntryMode(m: "pnl" | "balance") {
    setEntryMode(m);
    setSaveProblem(null);
    rememberEntryMode(m);
  }
  function savedEntryMode(): "pnl" | "balance" {
    try { return localStorage.getItem("daybook-entry-mode") === "balance" ? "balance" : "pnl"; } catch { return "pnl"; }
  }
  const [text, setText] = useState("");
  const [lotInput, setLotInput] = useState("");
  const [commText, setCommText] = useState("");
  const [noteText, setNoteText] = useState("");
  // After clearing a day or a commission, offer to put it back for a few seconds.
  const [undo, setUndo] = useState<{ message: string; restore: () => void } | null>(null);
  const dialogRef = useRef<HTMLDivElement>(null);
  const openerRef = useRef<HTMLElement | null>(null);

  const todayKey = toKey(today);
  const year = anchor.getFullYear();
  const month = anchor.getMonth();

  useEffect(() => {
    if (!undo) return;
    const id = setTimeout(() => setUndo(null), 6000);
    return () => clearTimeout(id);
  }, [undo]);

  // Pop-up keyboard support: Escape closes it, Tab stays inside it.
  useEffect(() => {
    if (!editing) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        closeModal();
      } else if (e.key === "Tab" && dialogRef.current) {
        const items = Array.from(
          dialogRef.current.querySelectorAll<HTMLElement>("button:not([disabled]), input:not([disabled]), textarea")
        );
        if (items.length === 0) return;
        const first = items[0];
        const last = items[items.length - 1];
        if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
        else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
      }
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [editing]); // eslint-disable-line react-hooks/exhaustive-deps

  function rememberOpener() {
    openerRef.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
  }
  // Close the pop-up and hand focus back to the button that opened it.
  function closeModal() {
    setEditing(null);
    const el = openerRef.current;
    if (el) setTimeout(() => el.focus(), 0);
  }

  function open(key: string) {
    rememberOpener();
    setEditing({ key, kind: "day" });
    setSaveProblem(null);
    setNoteText(notes[key] ?? "");
    const existing = trades[key];
    setText(existing !== undefined ? String(existing) : "");
    // A day saved from a balance reopens as a balance; a day typed as profit reopens as profit.
    setEntryMode(balances[key] !== undefined ? "balance" : existing !== undefined ? "pnl" : savedEntryMode());
    setBalanceText(balances[key] !== undefined ? String(balances[key]) : "");
    // Lot size: show what was saved. For a new trade, start from the last lot you used.
    const lastLot = lastLotBefore(lots, key);
    setLotInput(
      lots[key] !== undefined ? String(lots[key]) : existing === undefined && lastLot !== undefined ? String(lastLot) : ""
    );
  }
  // `sundayKey` is the Sunday after a Monday-to-Friday week, when its commission is paid.
  function openCommission(sundayKey: string) {
    rememberOpener();
    setEditing({ key: sundayKey, kind: "commission" });
    setSaveProblem(null);
    setBalanceText("");
    setEntryMode(commissions[sundayKey] !== undefined ? "pnl" : savedEntryMode());
    const suggestion = suggestedCommission(trades, sundayKey, settings.commissionPct);
    setCommText(
      commissions[sundayKey] !== undefined ? String(commissions[sundayKey]) : suggestion > 0 ? suggestion.toFixed(2) : ""
    );
  }

  // Not empty, but not a real number either (e.g. just "-").
  const invalid = text.trim() !== "" && Number.isNaN(parseFloat(text));
  const isLoss = text.trim().startsWith("-");
  // Lot size is optional, but if filled it must be a number above zero.
  const lotInvalid = lotInput.trim() !== "" && !(parseFloat(lotInput) > 0);
  // Commission must be a number that is zero or more.
  const commInvalid = commText.trim() !== "" && (Number.isNaN(parseFloat(commText)) || parseFloat(commText) < 0);
  // What the typed balance means (only looked at when the pop-up is open in balance mode).
  const dayBalance = editing?.kind === "day" && entryMode === "balance"
    ? dayPreview(capital, trades, commissions, editing.key, balanceText) : null;
  const commBalance = editing?.kind === "commission" && entryMode === "balance"
    ? commissionPreview(capital, trades, commissions, editing.key, balanceText, settings.commissionPct) : null;
  const startTooLow = dayBalance?.kind === "start" && dayBalance.balance <= 0; // a starting balance must be above 0
  // A note is saved together with the day's result, so warn rather than silently lose a note with no result.
  const noteAlone = editing?.kind === "day" && noteText.trim() !== "" &&
    (dayBalance ? dayBalance.kind === "empty" || dayBalance.kind === "start" : text.trim() === "");
  const bad =
    noteAlone ||
    (editing?.kind === "commission"
      ? commBalance
        ? commBalance.kind === "bad" || commBalance.kind === "too-high" || commBalance.kind === "needs-start"
        : commInvalid
      : dayBalance
        ? dayBalance.kind === "bad" || startTooLow || lotInvalid
        : invalid || lotInvalid);

  // The phone number keypad has no minus key, so this button adds/removes it.
  function toggleSign() {
    const t = text.trim();
    setText(t.startsWith("-") ? t.slice(1) : `-${t}`);
  }
  async function save() {
    if (!editing || bad || saving) return;
    const lot = lotInput.trim() === "" ? null : parseFloat(lotInput);
    if (editing.kind === "commission") {
      if (commBalance) setCommission(editing.key, commBalance.kind === "ok" ? commBalance.commission : null);
      else setCommission(editing.key, commText.trim() === "" ? null : parseFloat(commText));
    } else if (dayBalance) {
      if (dayBalance.kind === "start") {
        // No balance in Daybook yet: this becomes the starting balance (no profit or loss for the day).
        setSaving(true);
        const problem = await addCapital({ date: editing.key, kind: "start", amount: dayBalance.balance, note: "Starting balance" });
        setSaving(false);
        if (problem) { setSaveProblem(`Couldn't save: ${problem}`); return; }
      } else if (dayBalance.kind === "pnl") {
        setDay(editing.key, dayBalance.pnl, lot, parseFloat(balanceText.replace(/,/g, "")), noteText);
      } else {
        setDay(editing.key, null); // nothing typed: same as Clear
      }
    } else {
      setDay(editing.key, text.trim() === "" ? null : parseFloat(text), lot, null, noteText);
    }
    closeModal();
  }
  // Clear removes the day (or the commission) but keeps a few seconds to undo it.
  function clearDay() {
    if (!editing) return;
    const { key, kind } = editing;
    if (kind === "commission") {
      const previous = commissions[key];
      if (previous !== undefined) {
        setCommission(key, null);
        setUndo({ message: "Commission cleared", restore: () => setCommission(key, previous) });
      }
    } else {
      const previous = trades[key];
      const previousLot = lots[key];
      const previousBalance = balances[key];
      const previousNote = notes[key];
      if (previous !== undefined) {
        setDay(key, null);
        setUndo({ message: `${shortDate(key)} cleared`, restore: () => setDay(key, previous, previousLot ?? null, previousBalance ?? null, previousNote) });
      }
    }
    closeModal();
  }

  function step(dir: number) {
    if (mode === "week") setAnchor(addDays(anchor, 7 * dir));
    else if (mode === "month") setAnchor(new Date(year, month + dir, 1));
    else if (mode === "year") setAnchor(new Date(year + dir, 0, 1));
  }

  const monday = weekStart(anchor);
  const sundayKey = toKey(commissionSunday(monday));

  // Total of a day map (trades or commissions) for the period on screen.
  // A week includes the Sunday after it, because that is when its commission is paid.
  const periodSum = (map: DayMap) => {
    if (mode === "week") return [...weekDays(monday), commissionSunday(monday)].reduce((s, d) => s + (map[toKey(d)] ?? 0), 0);
    if (mode === "month") return sumPrefix(map, `${year}-${String(month + 1).padStart(2, "0")}`);
    if (mode === "year") return sumPrefix(map, `${year}-`);
    return Object.values(map).reduce((s, v) => s + v, 0);
  };
  const tradesTotal = useMemo(() => periodSum(trades), [mode, anchor, trades, year, month]); // eslint-disable-line react-hooks/exhaustive-deps
  const commTotal = useMemo(() => periodSum(commissions), [mode, anchor, commissions, year, month]); // eslint-disable-line react-hooks/exhaustive-deps
  const total = tradesTotal - commTotal;

  // Until your real numbers have loaded, nothing can be tapped, so nothing can be overwritten.
  if (failed) return (<><h1 className="sr-only">Calendar</h1><LoadError message={error} onRetry={reload} /></>);
  if (!ready) return (<><h1 className="sr-only">Calendar</h1><Skeleton /></>);

  // How this period compares with the one before it (not for All time), and its running total for the little chart.
  const prevAnchor = previousAnchor(mode, anchor);
  const prev = prevAnchor ? periodNet(trades, commissions, mode, prevAnchor) : null;
  const vsLast = prev && prev.entries > 0 ? { delta: Math.round((total - prev.net) * 100) / 100 } : null;
  const series = runningSeries(trades, commissions, mode, anchor);

  const heading =
    mode === "week" ? formatWeekRange(monday)
    : mode === "month" ? `${monthName(month)} ${year}`
    : mode === "year" ? String(year) : "All time";

  const weekComm = commissions[sundayKey];
  const summary = weekSummary(trades, weekDays(monday).map(toKey));
  const weekVibe = periodVibe("week", summary.wins, summary.losses, total);
  // The same facts for the month on screen: one dot per calendar week, coloured by how that week's days added up.
  const monthRows = mode === "month" ? monthGrid(year, month).map((row) => row.filter((d): d is Date => d !== null)) : [];
  const monthSummary = weekSummary(trades, monthRows.flat().map(toKey));
  const monthVibe = periodVibe("month", monthSummary.wins, monthSummary.losses, total);
  const monthTraded = monthRows.flat().filter((d) => trades[toKey(d)] !== undefined).length;
  const monthDots = monthRows.map((days, r) => {
    const vals = days.map((d) => trades[toKey(d)]).filter((v): v is number => v !== undefined);
    const net = vals.reduce((a, v) => a + v, 0);
    return { key: `w${r}`, label: `W${r + 1}`, state: vals.length === 0 ? ("none" as const) : resultState(net), today: days.some((d) => toKey(d) === todayKey) };
  });
  const dayText = (key: string, value: number) => `${shortDate(key)} ${money(value)}`;
  const tradedThisWeek = weekDays(monday).filter((d) => trades[toKey(d)] !== undefined).length;
  const commPct = weekComm === undefined ? null : commissionShare(weekComm, weekNetBeforeSunday(trades, sundayKey));
  const weekBubbles: BubbleItem[] = [
    ...weekDays(monday).map((d) => ({ key: toKey(d), value: trades[toKey(d)] ?? null, kind: "day" as const })),
    { key: sundayKey, value: weekComm ?? null, kind: "commission" as const },
  ];
  // Colour strength is compared with the biggest win or loss on screen.
  const monthPrefix = `${year}-${String(month + 1).padStart(2, "0")}`;
  const heatMax = maxAbsOf(
    mode === "week"
      ? weekDays(monday).map((d) => trades[toKey(d)]).filter((v): v is number => v !== undefined)
      : Object.entries(trades).filter(([k]) => k.startsWith(monthPrefix)).map(([, v]) => v)
  );
  const heatClass = (v: number | undefined) => (v === undefined ? "" : `${v >= 0 ? "win" : "loss"} h${heatLevel(v, heatMax)}`);

  return (
    <>
      <h1 className="sr-only">Calendar</h1>
      <div className="seg">
        {(["week", "month", "year", "all"] as Mode[]).map((m) => (
          <button key={m} className={mode === m ? "on" : ""} aria-pressed={mode === m} onClick={() => setMode(m)}>
            {m[0].toUpperCase() + m.slice(1)}
          </button>
        ))}
      </div>

      <div className="nav">
        {mode === "all" ? <span style={{ width: 40 }} /> : <button onClick={() => step(-1)} aria-label="Previous">‹</button>}
        <span aria-live="polite">{heading}</span>
        {mode === "all" ? <span style={{ width: 40 }} /> : <button onClick={() => step(1)} aria-label="Next">›</button>}
      </div>

      {error && <p className="neg" role="alert">{error}</p>}
      <div className={mode === "week" ? "card total-card compact" : "card total-card"}>
        <div className="total-row">
          <div className="total-main">
            <div className="label">Total P&amp;L</div>
            <div className={`big ${cls(total || undefined) || ""}`}><Money value={total} /></div>
            {commTotal > 0 && (
              <span className="stat-sub">After {money(commTotal)} commission (trades {money(tradesTotal)})</span>
            )}
            {vsLast && (
              <span className={`stat-sub vs ${vsLast.delta > 0 ? "pos" : vsLast.delta < 0 ? "neg" : ""}`}>
                {vsLast.delta === 0
                  ? `Same as ${PREVIOUS_LABEL[mode]}`
                  : `${vsLast.delta > 0 ? "▲" : "▼"} ${money(Math.abs(vsLast.delta))} ${vsLast.delta > 0 ? "up" : "down"} on ${PREVIOUS_LABEL[mode]}`}
              </span>
            )}
          </div>
          {series && !privacy.hidden && <Sparkline points={series} />}
        </div>
      </div>

      {mode === "month" && <TargetCard net={total} year={year} month={month} />}

      {mode === "week" && (
        <div className="view-switch" role="group" aria-label="Week view style">
          <button type="button" className={weekView === "list" ? "on" : ""} aria-pressed={weekView === "list"} onClick={() => chooseWeekView("list")}>List</button>
          <button type="button" className={weekView === "bubbles" ? "on" : ""} aria-pressed={weekView === "bubbles"} onClick={() => chooseWeekView("bubbles")}>Bubbles</button>
        </div>
      )}

      {mode === "week" && weekView === "bubbles" && (
        <BubbleView
          items={weekBubbles}
          todayKey={todayKey}
          onOpen={(key, kind) => (kind === "commission" ? openCommission(key) : open(key))}
          unitPx={72}
          labelMinPx={24}
          hint="Bigger bubble = bigger amount. Tap a bubble to open that day. A dashed bubble has nothing entered yet; the amber one is Sunday's commission."
          emptyText="Nothing this week yet."
        />
      )}

      {mode === "week" && weekView === "list" && (
        <>
          {weekDays(monday).map((d, i) => {
            const k = toKey(d);
            const v = trades[k];
            const lot = lots[k];
            // Right-hand meter: how big the day was next to the biggest day this week, and as a % of the account.
            const barPct = v === undefined || !(heatMax > 0) ? 0 : Math.max(6, Math.round((Math.abs(v) / heatMax) * 100));
            const base = capital.length === 0 ? 0 : balanceBefore(capital, trades, commissions, k) + capitalOn(capital, k);
            const dayPct = v !== undefined && base > 0 ? (v / base) * 100 : null;
            const streak = winStreakAt(trades, k);
            const holiday = holidayOn(k);
            return (
              <button
                key={k}
                className={`weekrow day ${heatClass(v)} ${k === todayKey ? "today" : ""}`}
                onClick={() => open(k)}
              >
                <div className="d">{d.getDate()}<small>{TRADING_DAYS[i]}</small></div>
                <div className={`v ${cls(v)}`}>
                  {v === undefined ? (
                    holiday ? (
                      <span className="holiday"><span aria-hidden="true">{holiday.icon} </span>{holiday.name}</span>
                    ) : k > todayKey ? (
                      <span className="upcoming">Upcoming</span>
                    ) : (
                      <>
                        <span aria-hidden="true">–</span>
                        <span className="sr-only">no trade</span>
                      </>
                    )
                  ) : (
                    money(v)
                  )}
                  {lot !== undefined && <small>Lot {lotText(lot)}</small>}
                  {tradedThisWeek >= 2 && summary.best?.key === k && <small className="crown">⭐ Best day</small>}
                  {streak >= STREAK_MIN && <small className="streak">🔥 {streak} wins in a row</small>}
                  {notes[k] !== undefined && !privacy.hidden && <small className="daynote">📝 {notes[k]}</small>}
                </div>
                <div className="meter" aria-hidden="true">
                  {v !== undefined && !privacy.hidden && (
                    <>
                      {dayPct !== null && <span className={`pct ${cls(v)}`}>{pctText(dayPct)}</span>}
                      <span className="bar"><i className={v >= 0 ? "win" : "loss"} style={{ width: `${barPct}%` }} /></span>
                    </>
                  )}
                </div>
                <span className="arrow" aria-hidden="true">{v === undefined ? "＋" : "↗"}</span>
              </button>
            );
          })}
          <button
            className={`weekrow comm-row ${sundayKey === todayKey ? "today" : ""}`}
            onClick={() => openCommission(sundayKey)}
          >
            <div className="d">{commissionSunday(monday).getDate()}<small>SUN</small></div>
            <div className="v">
              {weekComm === undefined ? <span className="muted">Commission</span> : <span className="commtext">−{money(weekComm)}</span>}
              <small>{weekComm === undefined ? "Paid on Sunday for this week" : "Commission paid"}</small>
            </div>
            <div className="meter" aria-hidden="true">
              {commPct !== null && !privacy.hidden && (
                <>
                  <span className="pct comm">{commPct.toLocaleString("en-GB", { maximumFractionDigits: 1 })}% of profit</span>
                  <span className="bar"><i className="comm" style={{ width: `${Math.max(6, Math.min(100, Math.round(commPct)))}%` }} /></span>
                </>
              )}
            </div>
            <span className="arrow" aria-hidden="true">{weekComm === undefined ? "＋" : "↗"}</span>
          </button>
          {weekVibe && (
            <PeriodHero
              vibe={weekVibe}
              wins={summary.wins}
              losses={summary.losses}
              traded={tradedThisWeek}
              resetKey={toKey(monday)}
              dots={weekDays(monday).map((d, i) => {
                const k = toKey(d), v = trades[k];
                return { key: k, label: TRADING_DAYS[i][0], state: resultState(v), today: k === todayKey };
              })}
              dotsLabel={`Daily results: ${weekDays(monday).map((d, i) => `${TRADING_DAYS[i]} ${resultState(trades[toKey(d)])}`).join(", ")}`}
              best={summary.best ? `${TRADING_DAYS[weekDays(monday).findIndex((d) => toKey(d) === summary.best!.key)]} ${money(summary.best.value)}` : undefined}
              worst={summary.worst ? `${TRADING_DAYS[weekDays(monday).findIndex((d) => toKey(d) === summary.worst!.key)]} ${money(summary.worst.value)}` : undefined}
            />
          )}
        </>
      )}

      {mode === "month" && (
        <div className="view-switch" role="group" aria-label="Month view style">
          <button type="button" className={monthView === "grid" ? "on" : ""} aria-pressed={monthView === "grid"} onClick={() => chooseMonthView("grid")}>Grid</button>
          <button type="button" className={monthView === "bubbles" ? "on" : ""} aria-pressed={monthView === "bubbles"} onClick={() => chooseMonthView("bubbles")}>Bubbles</button>
        </div>
      )}

      {mode === "month" && monthVibe && (
        <PeriodHero
          vibe={monthVibe}
          wins={monthSummary.wins}
          losses={monthSummary.losses}
          traded={monthTraded}
          resetKey={monthPrefix}
          dots={monthDots}
          dotsLabel={`Weekly results: ${monthDots.map((d) => `${d.label} ${d.state}`).join(", ")}`}
          best={monthSummary.best ? dayText(monthSummary.best.key, monthSummary.best.value) : undefined}
          worst={monthSummary.worst ? dayText(monthSummary.worst.key, monthSummary.worst.value) : undefined}
        />
      )}

      {mode === "month" && monthView === "bubbles" && (
        <BubbleView
          items={Object.entries(trades).filter(([k]) => k.startsWith(monthPrefix)).map(([key, value]) => ({ key, value, kind: "day" as const }))}
          todayKey={todayKey}
          onOpen={(key) => open(key)}
        />
      )}

      {mode === "month" && monthView === "grid" && (
        <>
          <div className="dow" aria-hidden="true">{TRADING_DAYS.map((d) => <div key={d}>{d}</div>)}</div>
          {monthGrid(year, month).map((row, r) => {
            // The Sunday after this row's week, when its commission is paid.
            const rowSunday = toKey(commissionSunday(weekStart(row.find(Boolean) as Date)));
            const rowComm = commissions[rowSunday];
            return (
              <div key={r} style={{ marginBottom: 8 }}>
                <div className="grid5">
                  {row.map((d, c) => {
                    if (!d) return <div key={c} className="cell empty" aria-hidden="true" />;
                    const k = toKey(d);
                    const v = trades[k];
                    const lot = lots[k];
                    const state = heatClass(v);
                    const holiday = holidayOn(k);
                    return (
                      <button
                        key={c}
                        className={`cell ${state} ${k === todayKey ? "today" : ""}`}
                        onClick={() => open(k)}
                      >
                        <span>
                          {d.getDate()}
                          <span className="sr-only"> {d.toLocaleDateString("en-GB", { weekday: "long" })}</span>
                        </span>
                        {v === undefined && holiday ? (
                          <>
                            <span aria-hidden="true">{holiday.icon}</span>
                            <span className="sr-only">{holiday.name}</span>
                          </>
                        ) : v === undefined ? (
                          <>
                            <span className="dash" aria-hidden="true">—</span>
                            <span className="sr-only">no trade</span>
                          </>
                        ) : (
                          <b>{signed(v)}</b>
                        )}
                        {lot !== undefined && (
                          <em className="lot"><span className="sr-only">lot </span>{lotText(lot)}</em>
                        )}
                        {notes[k] !== undefined && <span className="note-dot"><span className="sr-only">has a note</span></span>}
                        {v !== undefined && !privacy.hidden && heatMax > 0 && (
                          <span className="cell-bar" aria-hidden="true">
                            <i style={{ width: `${Math.max(8, Math.round((Math.abs(v) / heatMax) * 100))}%` }} />
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
                {rowComm !== undefined && (
                  <button className="comm-strip" onClick={() => openCommission(rowSunday)}>
                    {shortDate(rowSunday)} · Commission −{money(rowComm)}
                  </button>
                )}
              </div>
            );
          })}
        </>
      )}

      {mode === "year" && (
        <div className="months">
          {Array.from({ length: 12 }, (_, m) => {
            const p = `${year}-${String(m + 1).padStart(2, "0")}`;
            const t = sumPrefix(trades, p) - sumPrefix(commissions, p);
            // Nothing entered at all is not the same as breaking even, so it gets a dash instead of a green zero.
            const empty = ![trades, commissions].some((map) => Object.keys(map).some((k) => k.startsWith(p)));
            return (
              <button
                key={m}
                className="mini"
                onClick={() => { setAnchor(new Date(year, m, 1)); setMode("month"); }}
              >
                <h2>{monthName(m).slice(0, 3)}</h2>
                <div className="mg" aria-hidden="true">
                  {monthGrid(year, m).flat().map((d, i) => {
                    if (!d) return <i key={i} className="none" />;
                    const v = trades[toKey(d)];
                    return <i key={i} className={v === undefined ? "" : v >= 0 ? "win" : "loss"} />;
                  })}
                </div>
                {empty ? (
                  <div className="t muted"><span aria-hidden="true">—</span><span className="sr-only">no trades</span></div>
                ) : (
                  <div className={`t ${t === 0 ? "pos" : cls(t)}`}>{money(t)}</div>
                )}
              </button>
            );
          })}
        </div>
      )}

      {mode === "all" &&
        (Object.keys(trades).length === 0 ? (
          <p className="soon">No trades yet. Add one from the Week or Month view.</p>
        ) : (
          Array.from(new Set(Object.keys(trades).map((k) => k.slice(0, 4)))).sort().reverse().map((y) => {
            const t = sumPrefix(trades, `${y}-`) - sumPrefix(commissions, `${y}-`);
            return (
              <div key={y} className="allrow">
                <span>{y}</span>
                <span className={cls(t)}>{money(t)}</span>
              </div>
            );
          })
        ))}

      {undo && (
        <div className="toast" role="status">
          <span>{undo.message}</span>
          <button onClick={() => { undo.restore(); setUndo(null); }}>Undo</button>
        </div>
      )}

      {editing && (
        <div className="modal-bg" onClick={closeModal}>
          <div
            className="modal"
            ref={dialogRef}
            role="dialog"
            aria-modal="true"
            aria-labelledby="dialog-title"
            onClick={(e) => e.stopPropagation()}
          >
            <h2 id="dialog-title">{formatDate(fromKey(editing.key))} {fromKey(editing.key).getFullYear()}</h2>

            <div className="field-label" style={{ marginTop: 0 }}>
              {editing.kind === "day" ? "Enter the day as" : "Enter the commission as"}
            </div>
            <div className="chips">
              <button type="button" className={`chip ${entryMode === "pnl" ? "on" : ""}`} aria-pressed={entryMode === "pnl"}
                onClick={() => chooseEntryMode("pnl")}>
                {editing.kind === "day" ? "Profit / loss" : "Amount"}
              </button>
              <button type="button" className={`chip ${entryMode === "balance" ? "on" : ""}`} aria-pressed={entryMode === "balance"}
                onClick={() => chooseEntryMode("balance")}>
                Closing balance
              </button>
            </div>

            {editing.kind === "day" ? (
              <>
                {dayBalance ? (
                  <>
                    <input
                      autoFocus
                      inputMode="decimal"
                      aria-label="Closing balance"
                      placeholder="Closing balance, e.g. 5240.00"
                      value={balanceText}
                      onChange={(e) => setBalanceText(e.target.value)}
                      onKeyDown={(e) => e.key === "Enter" && save()}
                    />
                    {dayBalance.kind === "empty" && (
                      <p className="amount-hint muted">Type the balance your broker shows at the end of the day.</p>
                    )}
                    {dayBalance.kind === "bad" && (
                      <p className="neg amount-hint" role="alert">Enter a number of 0 or more, e.g. 5240.00</p>
                    )}
                    {dayBalance.kind === "start" && (
                      <p className={`amount-hint ${startTooLow ? "neg" : "muted"}`} role={startTooLow ? "alert" : undefined}>
                        {startTooLow
                          ? `A starting balance must be above ${symbol}0.`
                          : "Daybook has no balance yet, so this becomes your starting balance. No profit or loss is recorded for this day."}
                      </p>
                    )}
                    {dayBalance.kind === "pnl" && (
                      <>
                        <p className="amount-hint muted">
                          Balance at the end of the day before: {money(dayBalance.previous)}
                        </p>
                        <p className={`amount-hint ${dayBalance.pnl < 0 ? "neg" : "pos"}`} aria-live="polite">
                          This day&apos;s profit / loss: <strong>{signed(dayBalance.pnl)}</strong>
                        </p>
                        {dayBalance.missedDays > 0 && (
                          <p className="amount-hint muted">
                            Nothing entered for {dayBalance.missedDays === 1 ? "1 day" : `${dayBalance.missedDays} days`} before this, so
                            this covers {dayBalance.missedDays + 1} days.
                          </p>
                        )}
                        {dayBalance.laterEntries && (
                          <p className="amount-hint muted">
                            Days after this one were worked out from the old figure. Re-enter them if they now look wrong.
                          </p>
                        )}
                      </>
                    )}
                  </>
                ) : (
                <>
                <div className="amount-row">
                  <button
                    type="button"
                    className={`b-sign ${isLoss ? "loss" : "win"}`}
                    aria-label={isLoss ? "Loss. Tap to switch to profit" : "Profit. Tap to switch to loss"}
                    // Keep the keypad open: don't let the button steal focus from the box.
                    onPointerDown={(e) => e.preventDefault()}
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={toggleSign}
                  >
                    {isLoss ? "−" : "+"}
                  </button>
                  <input
                    autoFocus
                    inputMode="decimal"
                    className={isLoss ? "neg" : ""}
                    aria-label="Profit or loss amount"
                    placeholder="Amount"
                    value={text}
                    onChange={(e) => setText(e.target.value)}
                    onKeyDown={(e) => e.key === "Enter" && save()}
                  />
                </div>
                {invalid && <p className="neg amount-hint" role="alert">Enter a number, e.g. 41.10</p>}
                </>
                )}

                <div className="field-label">Lot size you traded</div>
                <div className="chips">
                  {LOT_CHOICES.map((c) => (
                    <button
                      key={c}
                      type="button"
                      className={`chip ${parseFloat(lotInput) === c ? "on" : ""}`}
                      aria-pressed={parseFloat(lotInput) === c}
                      onClick={() => setLotInput(String(c))}
                    >
                      {lotText(c)}
                    </button>
                  ))}
                </div>
                <input
                  inputMode="decimal"
                  aria-label="Lot size"
                  placeholder="Or type a lot size, e.g. 0.06"
                  value={lotInput}
                  onChange={(e) => setLotInput(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && save()}
                />
                {lotInvalid && <p className="neg amount-hint" role="alert">Enter a number above 0, e.g. 0.01</p>}
                {accountBalance(capital, trades, commissions) !== null && !privacy.hidden && (
                  <p className="amount-hint muted">
                    Your balance supports {lotText(lotStep(accountBalance(capital, trades, commissions)!).lot)} lots (0.01 per {symbol}1,000).
                  </p>
                )}

                <label className="field-label" htmlFor="day-note">Note (optional)</label>
                <textarea
                  id="day-note"
                  className="note-input"
                  rows={2}
                  maxLength={NOTE_MAX}
                  placeholder="e.g. Big news day"
                  value={noteText}
                  onChange={(e) => setNoteText(e.target.value)}
                />
                {noteAlone && (
                  <p className="amount-hint muted" role="status">
                    {dayBalance?.kind === "start"
                      ? "A starting balance has no day result, so it can't hold a note. Remove the note to save."
                      : "Enter the day's result too: a note is saved with it."}
                  </p>
                )}
              </>
            ) : (
              <>
                {commBalance ? (
                  <>
                    <input
                      autoFocus
                      inputMode="decimal"
                      aria-label="Balance after the commission"
                      placeholder="Balance after commission, e.g. 5190.00"
                      value={balanceText}
                      onChange={(e) => setBalanceText(e.target.value)}
                      onKeyDown={(e) => e.key === "Enter" && save()}
                    />
                    {commBalance.kind === "empty" && (
                      <p className="amount-hint muted">
                        Type the balance your broker shows after the commission was taken. Daybook works out the commission
                        from the drop since Friday.
                      </p>
                    )}
                    {commBalance.kind === "bad" && (
                      <p className="neg amount-hint" role="alert">Enter a number of 0 or more, e.g. 5190.00</p>
                    )}
                    {commBalance.kind === "needs-start" && (
                      <p className="neg amount-hint" role="alert">
                        Daybook has no balance to compare with yet. Enter a closing balance on a trading day first.
                      </p>
                    )}
                    {commBalance.kind === "too-high" && (
                      <p className="neg amount-hint" role="alert">
                        That is {money(commBalance.gain)} higher than Friday&apos;s balance, so it can&apos;t be commission. Check the
                        figure, or enter the week&apos;s days first.
                      </p>
                    )}
                    {commBalance.kind === "ok" && (
                      <p className="amount-hint muted" aria-live="polite">
                        Commission: <strong>{money(commBalance.commission)}</strong>
                        {commBalance.weekProfit > 0
                          ? ` (${Math.round((commBalance.commission / commBalance.weekProfit) * 1000) / 10}% of the week's ${money(commBalance.weekProfit)} profit; ${settings.commissionPct}% would be ${money(commBalance.suggested)})`
                          : " (the week's trades made no profit)"}
                      </p>
                    )}
                  </>
                ) : (
                <>
                <div className="field-label" style={{ marginTop: 0 }}>
                  Broker commission ({settings.commissionPct}% of the week&apos;s profit)
                </div>
                <input
                  autoFocus
                  inputMode="decimal"
                  aria-label="Broker commission"
                  placeholder="Commission, e.g. 45.00"
                  value={commText}
                  onChange={(e) => setCommText(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && save()}
                />
                {commInvalid ? (
                  <p className="neg amount-hint" role="alert">Enter a number of 0 or more, e.g. 45.00</p>
                ) : (
                  <p className="amount-hint muted">
                    This week&apos;s trades (Mon–Fri): {money(weekNetBeforeSunday(trades, editing.key))}. Change the number if
                    your broker took a different amount, or empty it for none.
                  </p>
                )}
                </>
                )}
              </>
            )}

            {saveProblem && <p className="neg amount-hint" role="alert">{saveProblem}</p>}
            <div className="btns">
              <button className="b-cancel" onClick={closeModal}>Cancel</button>
              <button className="b-clear" onClick={clearDay}>Clear</button>
              <button className="b-save" onClick={save} disabled={bad || saving}>{saving ? "Saving…" : "Save"}</button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
