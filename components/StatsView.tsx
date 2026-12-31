"use client";
import { useMemo, useState } from "react";
import { formatWeekRange, fromKey } from "@/lib/dates";
import {
  bestAndWorstWeek, bestAndWorstWeekday, weekSummaries, weekdayStats,
} from "@/lib/weekday-stats";
import { STATS_CARDS } from "@/lib/cards";
import { BarChart } from "./AnalyticsView";
import CopyReportView from "./CopyReportView";
import PageTabs from "./PageTabs";
import CustomiseCards, { useCardChoices } from "./CustomiseCards";
import { useData } from "./DataProvider";
import { LoadError, Skeleton } from "./LoadState";
import { useFmt } from "./Privacy";

const cls = (n: number) => (n > 0 ? "pos" : n < 0 ? "neg" : "");

const COPY_CARDS = STATS_CARDS.filter((c) => c.id === "stats-copy-report");
const WEEKDAY_CARDS = STATS_CARDS.filter((c) => c.id !== "stats-copy-report");

export default function StatsView() {
  const { trades, commissions, ready, failed, error, reload } = useData();
  const { money } = useFmt();
  const { show } = useCardChoices();
  const [tab, setTab] = useState<"weekdays" | "copy">("weekdays");

  const stats = useMemo(() => weekdayStats(trades), [trades]);
  const { best, worst } = useMemo(() => bestAndWorstWeekday(stats), [stats]);
  const weeks = useMemo(() => weekSummaries(trades, commissions), [trades, commissions]);
  const weekPair = useMemo(() => bestAndWorstWeek(weeks), [weeks]);

  if (failed) return <LoadError message={error} onRetry={reload} />;
  if (!ready) return <Skeleton />;

  if (!best) {
    return <p className="soon">Log a few trading days on the Calendar and your statistics will appear here.</p>;
  }

  const bars = stats.map((s) => ({ label: s.short, value: s.days ? s.average : null }));
  const bestIndex = stats.findIndex((s) => s.name === best.name);
  const weekLabel = (start: string) => formatWeekRange(fromKey(start));
  const pct = (n: number) => `${Math.round(n * 100)}%`;

  return (
    <>
      <PageTabs label="Insights section" value={tab} onChange={setTab}
        tabs={[{ id: "weekdays", label: "Weekdays" }, { id: "copy", label: "Copy trader" }]} />

      {tab === "copy" ? (
        <>
          <CustomiseCards cards={COPY_CARDS} />
          {show("stats-copy-report") ? <CopyReportView /> : <p className="soon">The copy report is hidden. Tap Customise to show it.</p>}
        </>
      ) : (
        <>
      <CustomiseCards cards={WEEKDAY_CARDS} alwaysShown="Best trading day" />

      <div className="card" style={{ marginBottom: 12 }}>
        <div className="label">Best trading day</div>
        <div className={`big ${cls(best.average)}`}>{best.name}</div>
        <div className="label sub" style={{ fontSize: 14, marginTop: 4 }}>
          Averages {money(best.average)} a day over {best.days} {best.days === 1 ? best.name : `${best.name}s`},
          {" "}{money(best.total)} in total. {pct(best.winRate)} of them were profitable.
        </div>
        {worst && (
          <div className="label sub" style={{ fontSize: 14, marginTop: 8 }}>
            Weakest day: <strong>{worst.name}</strong>, averaging {money(worst.average)}.
          </div>
        )}
      </div>

      {show("stats-weekday-chart") && <div className="card" style={{ marginBottom: 12 }}>
        <div className="label">Average profit by weekday</div>
        <BarChart bars={bars} showValues format={money} highlight={bestIndex} label="Average profit by weekday" fancy unit="weekday" />
      </div>}

      {show("stats-weekday-table") && <div className="card" style={{ marginBottom: 12, overflowX: "auto" }}>
        <div className="label">Weekday breakdown</div>
        <table style={{ width: "100%", borderCollapse: "collapse", marginTop: 8, fontSize: 14 }}>
          <thead>
            <tr style={{ color: "var(--muted)", textAlign: "right" }}>
              <th style={{ textAlign: "left", fontWeight: 600, padding: "4px 0" }}>Day</th>
              <th style={{ fontWeight: 600 }}>Days</th>
              <th style={{ fontWeight: 600 }}>Total</th>
              <th style={{ fontWeight: 600 }}>Average</th>
              <th style={{ fontWeight: 600 }}>Win rate</th>
            </tr>
          </thead>
          <tbody>
            {stats.map((s) => (
              <tr key={s.name} className={s.name === best.name ? "wd-best" : undefined} style={{ textAlign: "right", borderTop: "1px solid var(--line)" }}>
                <td style={{ textAlign: "left", padding: "8px 0", fontWeight: s.name === best.name ? 700 : 400 }}>
                  {s.short}{s.name === best.name ? " ★" : ""}
                </td>
                <td>{s.days}</td>
                <td className={cls(s.total)}>{s.days ? money(s.total) : "–"}</td>
                <td className={cls(s.average)}>{s.days ? money(s.average) : "–"}</td>
                <td>{s.days ? pct(s.winRate) : "–"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>}

      {weekPair.best && (show("stats-best-week") || show("stats-worst-week")) && (
        <div className="row2 tiles">
          {show("stats-best-week") && <div className="card">
            <div className="label">Best week</div>
            <div className={`tile ${cls(weekPair.best.net)}`}>{money(weekPair.best.net)}</div>
            <small>{weekLabel(weekPair.best.start)}</small>
            <small>{weekPair.best.days} {weekPair.best.days === 1 ? "day" : "days"}, after commission</small>
          </div>}
          {show("stats-worst-week") && (weekPair.worst ? (
            <div className="card">
              <div className="label">Worst week</div>
              <div className={`tile ${cls(weekPair.worst.net)}`}>{money(weekPair.worst.net)}</div>
              <small>{weekLabel(weekPair.worst.start)}</small>
              <small>{weekPair.worst.days} {weekPair.worst.days === 1 ? "day" : "days"}, after commission</small>
            </div>
          ) : (
            <div className="card">
              <div className="label">Weeks logged</div>
              <div className="tile">1</div>
              <small>Log more to compare weeks</small>
            </div>
          ))}
        </div>
      )}

        </>
      )}
    </>
  );
}
