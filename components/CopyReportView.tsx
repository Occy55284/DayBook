"use client";
import { useMemo } from "react";
import { fromKey, monthName } from "@/lib/dates";
import { capitalSummary } from "@/lib/capital";
import { BarChart } from "./AnalyticsView";
import {
  consistency, drawdownPct, maxDrawdown, monthlyReturns, returnHighlights, riskStats,
} from "@/lib/copy-report";
import { useData } from "./DataProvider";
import { useCurrencySymbol, useFmt } from "./Privacy";

const cls = (n: number) => (n > 0 ? "pos" : n < 0 ? "neg" : "");
// "Nov 2026" (or just "Nov"). Always three letters, so September is "Sep", not "Sept".
const monthLabel = (month: string, withYear = true) => {
  const [year, m] = month.split("-").map(Number);
  const name = monthName(m - 1).slice(0, 3);
  return withYear ? `${name} ${year}` : name;
};
// The table and chart show the latest months only, so they stay readable after years of data.
const SHOWN_MONTHS = 12;
const day = (key: string) => fromKey(key).toLocaleDateString("en-GB", { day: "numeric", month: "short" });
// With fewer logged days than this, the figures are only a first impression.
const ENOUGH_DAYS = 20;

// "How is my copy trader doing?": the worst fall, the risk figures, how consistent the results are,
// and the return on capital month by month. Everything is worked out from days already logged.
export default function CopyReportView() {
  const { trades, commissions, capital } = useData();
  const { money, plainPct, pct } = useFmt();
  const symbol = useCurrencySymbol();

  const dd = useMemo(() => maxDrawdown(trades, commissions), [trades, commissions]);
  const risk = useMemo(() => riskStats(trades), [trades]);
  const cons = useMemo(() => consistency(trades, commissions), [trades, commissions]);
  const months = useMemo(() => monthlyReturns(trades, commissions, capital), [trades, commissions, capital]);
  const highlights = useMemo(() => returnHighlights(months), [months]);
  const moneyIn = useMemo(() => {
    const s = capitalSummary(capital, 0);
    return s.ownMoney + s.bonus;
  }, [capital]);

  if (risk.days === 0) return null;

  const shown = months.slice(-SHOWN_MONTHS);

  const ddPct = drawdownPct(dd, moneyIn);
  const ofWeeks = cons.weeks ? Math.round((cons.profitableWeeks / cons.weeks) * 100) : 0;
  const ofMonths = cons.months ? Math.round((cons.profitableMonths / cons.months) * 100) : 0;

  return (
    <>
      <h2 className="title" style={{ fontSize: 20, margin: "24px 2px 12px" }}>How is my copy trader doing?</h2>

      <div className="card" style={{ marginBottom: 12 }}>
        <div className="label">Maximum drawdown</div>
        <div className={`big ${dd.amount > 0 ? "neg" : "pos"}`}>
          {dd.amount > 0 ? `-${money(dd.amount)}` : money(0)}
        </div>
        <div className="label sub" style={{ fontSize: 14, marginTop: 4 }}>
          {dd.amount > 0 && dd.to ? (
            <>
              The biggest fall from a high point, after commission
              {ddPct !== null ? <> ({plainPct(ddPct)} of the account)</> : null}.
              {" "}From {dd.from ? day(dd.from) : "the start"} to {day(dd.to)}.
            </>
          ) : (
            <>No fall from a high point yet. Your account has only gone up.</>
          )}
        </div>
        <div className="label sub" style={{ fontSize: 14, marginTop: 8 }}>
          {dd.currentAmount > 0
            ? <>Right now you are <strong>{money(dd.currentAmount)}</strong> below your latest high{dd.currentPeakDay ? ` (${day(dd.currentPeakDay)})` : ""}.</>
            : <>Right now you are at a new high.</>}
        </div>
      </div>

      <div className="row2 tiles">
        <div className="card">
          <div className="label">Profit factor</div>
          <div className={`tile ${risk.profitFactor === null ? "pos" : risk.profitFactor >= 1 ? "pos" : "neg"}`}>
            {risk.profitFactor === null ? "–" : risk.profitFactor.toFixed(2)}
          </div>
          <small>{risk.profitFactor === null ? "no losing days yet" : `won for every ${symbol}1 lost`}</small>
        </div>
        <div className="card">
          <div className="label">Win / loss days</div>
          <div className="tile">{risk.wins} / {risk.losses}</div>
          <small>{risk.days} days logged</small>
        </div>
        <div className="card">
          <div className="label">Average win</div>
          <div className="tile pos">{risk.avgWin === null ? "–" : money(risk.avgWin)}</div>
          <small>on a winning day</small>
        </div>
        <div className="card">
          <div className="label">Average loss</div>
          <div className={`tile ${risk.avgLoss === null ? "" : "neg"}`}>{risk.avgLoss === null ? "–" : `-${money(risk.avgLoss)}`}</div>
          <small>on a losing day</small>
        </div>
        <div className="card">
          <div className="label">Best run</div>
          <div className="tile pos">{risk.bestRun}</div>
          <small>{risk.bestRun === 1 ? "winning day" : "winning days"} in a row</small>
        </div>
        <div className="card">
          <div className="label">Worst run</div>
          <div className={`tile ${risk.worstRun > 0 ? "neg" : ""}`}>{risk.worstRun}</div>
          <small>{risk.worstRun === 1 ? "losing day" : "losing days"} in a row</small>
        </div>
      </div>

      <div className="card" style={{ marginBottom: 12 }}>
        <div className="label">Consistency (after commission)</div>
        <table style={{ width: "100%", borderCollapse: "collapse", marginTop: 8, fontSize: 15 }}>
          <tbody>
            <tr>
              <td style={{ padding: "6px 0" }}>Profitable weeks</td>
              <td style={{ textAlign: "right" }}><strong>{cons.profitableWeeks} of {cons.weeks}</strong> ({ofWeeks}%)</td>
            </tr>
            <tr style={{ borderTop: "1px solid var(--line)" }}>
              <td style={{ padding: "6px 0" }}>Profitable months</td>
              <td style={{ textAlign: "right" }}><strong>{cons.profitableMonths} of {cons.months}</strong> ({ofMonths}%)</td>
            </tr>
          </tbody>
        </table>
      </div>

      <div className="card" style={{ marginBottom: 12 }}>
        <div className="label">Return on capital, month by month</div>
        {highlights.average === null ? (
          <p className="amount-hint muted" style={{ marginTop: 8 }}>
            Add your starting balance or own money in the &ldquo;Return on your money&rdquo; card on the Analytics tab,
            and each month&rsquo;s profit will be shown as a % of your account.
          </p>
        ) : (
          <>
            <div className="row2 tiles" style={{ marginTop: 18, marginBottom: 8 }}>
              <div>
                <div className="label">Average month</div>
                <div className={`tile ${cls(highlights.average)}`}>{pct(highlights.average)}</div>
                <small>across {months.filter((m) => m.pct !== null).length} months</small>
              </div>
              <div>
                <div className="label">Best month</div>
                <div className={`tile ${cls(highlights.best!.pct!)}`}>{pct(highlights.best!.pct!)}</div>
                <small>{monthLabel(highlights.best!.month)}</small>
              </div>
            </div>
            <BarChart bars={shown.map((m) => ({ label: monthLabel(m.month, false), value: m.pct }))} showValues format={pct} label="Return on capital by month" />
            <table style={{ width: "100%", borderCollapse: "collapse", marginTop: 8, fontSize: 14 }}>
              <thead>
                <tr style={{ color: "var(--muted)", textAlign: "right" }}>
                  <th style={{ textAlign: "left", fontWeight: 600, padding: "4px 0" }}>Month</th>
                  <th style={{ fontWeight: 600 }}>Profit</th>
                  <th style={{ fontWeight: 600 }}>Return</th>
                </tr>
              </thead>
              <tbody>
                {[...shown].reverse().map((m) => (
                  <tr key={m.month} style={{ textAlign: "right", borderTop: "1px solid var(--line)" }}>
                    <td style={{ textAlign: "left", padding: "8px 0" }}>{monthLabel(m.month)}</td>
                    <td className={cls(m.profit)}>{money(m.profit)}</td>
                    <td className={m.pct === null ? "" : cls(m.pct)}>{m.pct === null ? "–" : pct(m.pct)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <p className="amount-hint muted" style={{ marginTop: 8 }}>
              Each month&rsquo;s profit (after commission) as a % of your account at the start of that month, plus any money
              you added during it. Money taken out lowers the next month&rsquo;s starting account.
              {months.length > SHOWN_MONTHS ? ` Showing the latest ${SHOWN_MONTHS} months.` : ""}
              {highlights.worst ? ` Worst month: ${monthLabel(highlights.worst.month)} (${pct(highlights.worst.pct!)}).` : ""}
            </p>
          </>
        )}
      </div>

      {risk.days < ENOUGH_DAYS && (
        <p className="amount-hint muted">
          These figures come from only {risk.days} logged {risk.days === 1 ? "day" : "days"}, so treat them as a first
          impression. The biggest fall in particular usually gets larger the longer you track.
        </p>
      )}
    </>
  );
}
