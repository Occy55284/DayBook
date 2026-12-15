"use client";
import Link from "next/link";
import { toKey } from "@/lib/dates";
import { monthTargetProgress, targetPaceFraction } from "@/lib/target";
import { useData } from "./DataProvider";
import { usePrivacy, useFmt } from "./Privacy";

const days = (n: number) => `${n} trading ${n === 1 ? "day" : "days"}`;

// Progress towards your monthly profit target, with a countdown in trading days.
// `net` is the month's profit after commission; `year` and `month` (0 = January) say which month is on screen.
export default function TargetCard({ net, year, month }: { net: number; year: number; month: number }) {
  const { settings, trades } = useData();
  const today = new Date();
  return (
    <TargetView
      target={settings.monthlyTarget}
      net={net}
      year={year}
      month={month}
      today={today}
      todayLogged={trades[toKey(today)] !== undefined}
    />
  );
}

// The card itself. It only shows what it is given, so it can be tried out with any numbers.
export function TargetView({ target, net, year, month, today, todayLogged }: {
  target: number | null; net: number; year: number; month: number; today: Date; todayLogged: boolean;
}) {
  const { money, plainPct } = useFmt();
  const { hidden } = usePrivacy();
  // No target yet: a gentle nudge to Settings.
  if (target === null) {
    return (
      <Link href="/settings" className="card target-empty">
        Set a monthly profit target <span aria-hidden="true">›</span>
      </Link>
    );
  }

  const p = monthTargetProgress({ target, net, year, month, today, todayLogged });
  const width = Math.min(100, p.pct);
  const pace = hidden ? null : targetPaceFraction(p);

  const right =
    p.status === "reached" ? (net > target ? `Target reached, ${money(net - target)} over` : "Target reached")
    : p.status === "notStarted" ? `${days(p.totalDays)} in this month`
    : p.status === "missed" ? (p.phase === "past" ? `Missed by ${money(p.remaining)}` : `No trading days left, ${money(p.remaining)} short`)
    : `${days(p.daysLeft)} left`;

  // The ring: it starts at the top and fills clockwise. The small white tick (while the month is under way)
  // is where you should be by now, so you can see at a glance whether you are ahead of or behind it.
  const R = 44, C = 2 * Math.PI * R;
  const angle = pace === null ? 0 : pace * 2 * Math.PI - Math.PI / 2;
  return (
    <div className={`card target-card tr-${p.status}`}>
      <div className="tr-row">
        <div
          className={`tr-ring ${hidden ? "masked" : ""}`}
          role="progressbar"
          aria-label="Progress towards monthly target"
          {...(hidden ? {} : { "aria-valuemin": 0, "aria-valuemax": 100, "aria-valuenow": Math.round(width) })}
        >
          {/* key = month, so the ring fills again when you move to another month */}
          <svg viewBox="0 0 108 108" key={`${year}-${month}`} aria-hidden="true">
            <circle className="tr-track" cx="54" cy="54" r={R} />
            <circle
              className="tr-fill" cx="54" cy="54" r={R}
              style={hidden ? undefined : { ["--c" as string]: C, ["--off" as string]: C * (1 - width / 100), strokeDasharray: C, strokeDashoffset: C * (1 - width / 100) }}
            />
            {pace !== null && (
              <line className="tr-pace" x1={54 + (R - 9) * Math.cos(angle)} y1={54 + (R - 9) * Math.sin(angle)}
                x2={54 + (R + 9) * Math.cos(angle)} y2={54 + (R + 9) * Math.sin(angle)} />
            )}
          </svg>
          <span className="tr-pct">{plainPct(p.pct)}</span>
        </div>
        <div className="tr-text">
          <div className="label">Monthly target</div>
          <div className="target-line">
            <span className={p.status === "reached" ? "pos" : ""}>{money(net)}</span>
            <span className="muted"> of {money(target)}</span>
          </div>
          <div className="tr-status">{right}</div>
        </div>
      </div>
      {p.perDay !== null && (p.status === "onTrack" || p.status === "behind" || p.status === "notStarted") && (
        <span className="stat-sub">
          Need {money(p.perDay)} a day to get there
          {p.status !== "notStarted" && (
            <> · <span className={p.status === "onTrack" ? "pos" : "target-behind"}>{p.status === "onTrack" ? "On track" : "Behind pace"}</span></>
          )}
          {pace !== null && <> · <span className="tr-key">tick = pace</span></>}
        </span>
      )}
    </div>
  );
}
