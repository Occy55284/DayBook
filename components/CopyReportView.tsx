"use client";
import { useMemo } from "react";
import { fromKey } from "@/lib/dates";
import { capitalSummary } from "@/lib/capital";
import { commissionDrag, consistency, drawdownPct, maxDrawdown, riskStats } from "@/lib/copy-report";
import { useData } from "./DataProvider";
import { useFmt } from "./Privacy";

const cls = (n: number) => (n > 0 ? "pos" : n < 0 ? "neg" : "");
const day = (key: string) => fromKey(key).toLocaleDateString("en-GB", { day: "numeric", month: "short" });
// With fewer logged days than this, the figures are only a first impression.
const ENOUGH_DAYS = 20;

// "How is my copy trader doing?": the worst fall, the risk figures, how consistent the results are,
// and how much of the profit the broker's commission takes. Everything is worked out from days already logged.
export default function CopyReportView() {
  const { trades, commissions, capital } = useData();
  const { money, plainPct } = useFmt();

  const dd = useMemo(() => maxDrawdown(trades, commissions), [trades, commissions]);
  const risk = useMemo(() => riskStats(trades), [trades]);
  const cons = useMemo(() => consistency(trades, commissions), [trades, commissions]);
  const drag = useMemo(() => commissionDrag(trades, commissions), [trades, commissions]);
  const moneyIn = useMemo(() => {
    const s = capitalSummary(capital, 0);
    return s.ownMoney + s.bonus;
  }, [capital]);

  if (risk.days === 0) return null;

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
          <small>{risk.profitFactor === null ? "no losing days yet" : "won for every £1 lost"}</small>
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
        <div className="label">Commission: what you keep</div>
        <table style={{ width: "100%", borderCollapse: "collapse", marginTop: 8, fontSize: 15 }}>
          <tbody>
            <tr>
              <td style={{ padding: "6px 0" }}>Made by the trades</td>
              <td className={cls(drag.gross)} style={{ textAlign: "right" }}>{money(drag.gross)}</td>
            </tr>
            <tr style={{ borderTop: "1px solid var(--line)" }}>
              <td style={{ padding: "6px 0" }}>Taken as commission</td>
              <td className={drag.commission > 0 ? "neg" : ""} style={{ textAlign: "right" }}>
                {drag.commission > 0 ? `-${money(drag.commission)}` : money(0)}
              </td>
            </tr>
            <tr style={{ borderTop: "1px solid var(--line)", fontWeight: 700 }}>
              <td style={{ padding: "6px 0" }}>You kept</td>
              <td className={cls(drag.kept)} style={{ textAlign: "right" }}>{money(drag.kept)}</td>
            </tr>
          </tbody>
        </table>
        {drag.pctTaken !== null && (
          <p className="amount-hint muted" style={{ marginTop: 8 }}>
            Commission has taken {plainPct(drag.pctTaken)} of what the trades made.
            It is only charged on profitable weeks, so a losing week costs you the whole loss.
          </p>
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
