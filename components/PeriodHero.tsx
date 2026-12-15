import type { Vibe } from "@/lib/week";

// The card at the top of the Week and Month views: a quiet label, one big "green days" number, a row of
// result dots (one per day for a week, one per week for a month) and a single line of facts.
export type HeroDot = { key: string; label: string; state: "win" | "loss" | "flat" | "none"; today: boolean };

export default function PeriodHero({ vibe, wins, losses, traded, dots, dotsLabel, resetKey, best, worst }: {
  vibe: Vibe;
  wins: number;
  losses: number;
  traded: number;            // how many days had a result entered
  dots: HeroDot[];
  dotsLabel: string;         // read out by screen readers, e.g. "Daily results: Mon win, Tue loss"
  resetKey: string;          // changes with the period, so the dots pop in again when you move to another one
  best?: string;             // e.g. "Mon £80.94"
  worst?: string;
}) {
  const rate = wins + losses > 0 ? Math.round((wins / (wins + losses)) * 100) : 0;
  return (
    <div className={`week-hero ${vibe.tone}`}>
      <div className="wh-label">// {vibe.text}</div>
      <div className="wh-main">
        <div className="wh-big">
          <span className={`wh-num ${vibe.tone}`}>{wins}<em>/{traded}</em></span>
          <small>{wins === 1 ? "green day" : "green days"}</small>
        </div>
        <div className="wh-dots" key={resetKey} role="img" aria-label={dotsLabel}>
          {dots.map((d, i) => (
            <span key={d.key} className={`wh-dot ${d.today ? "today" : ""}`} style={{ ["--i" as string]: i }}>
              <i className={d.state} />
              <small>{d.label}</small>
            </span>
          ))}
        </div>
      </div>
      <div className="wh-foot">
        <span><b>{rate}%</b> win rate</span>
        {best && <span>Best <b className="pos">{best}</b></span>}
        {worst && <span>Worst <b className="neg">{worst}</b></span>}
      </div>
    </div>
  );
}
