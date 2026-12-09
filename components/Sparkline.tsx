// A small line showing how a running total builds up. Green if it ends at or above 0, red if below.
// A dashed line marks 0 when the total goes both above and below it. Decorative: the figures beside it say the same.
export default function Sparkline({ points }: { points: number[] }) {
  const min = Math.min(...points, 0);
  const max = Math.max(...points, 0);
  if (points.length < 2 || max === min) return null;
  const W = 100;
  const H = 40;
  const pad = 3;
  const x = (i: number) => (i / (points.length - 1)) * W;
  const y = (v: number) => pad + (1 - (v - min) / (max - min)) * (H - pad * 2);
  const line = points.map((v, i) => `${x(i).toFixed(2)},${y(v).toFixed(2)}`).join(" ");
  const zero = y(0);
  const up = points[points.length - 1] >= 0;
  return (
    <svg className={`spark ${up ? "up" : "down"}`} viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" aria-hidden="true" focusable="false">
      {min < 0 && max > 0 && <line className="zero" x1="0" x2={W} y1={zero} y2={zero} />}
      <polygon className="area" points={`0,${zero.toFixed(2)} ${line} ${W},${zero.toFixed(2)}`} />
      <polyline className="line" points={line} />
    </svg>
  );
}
