import { formatNumber } from "@/lib/format";
import { yDomain } from "@/lib/domain/trends";
import type { Point } from "@/lib/supabase/confirmed";

const W = 300, H = 96, L = 6, R = 34, T = 8, B = 8;
const ts = (d: string) => Date.parse(`${d}T12:00:00+05:30`);

// Server-rendered SVG (no client code), so it prints in black and white without waiting for a chart
// library to lay out. Used on dashboard cards and the doctor sheet; the detail page uses TrendChart.
// Band = the range printed on the latest report (§5.3). Points outside their own report's range are
// hollow: shape, not colour, carries the difference. Decorative: the card or table states every value.
export function MiniTrend({ points, band }: { points: Point[]; band: { low: number | null; high: number | null } | null }) {
  if (points.length === 0) return null;
  const vals = points.map((p) => p.value!);
  const edges = [band?.low, band?.high].filter((e): e is number => e != null);
  const [y0, y1] = yDomain(vals, edges);
  const y = (v: number) => T + (1 - (v - y0) / (y1 - y0)) * (H - T - B);
  const t0 = ts(points[0].date), t1 = ts(points[points.length - 1].date);
  const x = (d: string) => (t1 === t0 ? (L + W - R) / 2 : L + 6 + ((ts(d) - t0) / (t1 - t0)) * (W - R - L - 12));
  const xy = points.map((p) => [x(p.date), y(p.value!)] as const);
  const top = band ? y(Math.min(band.high ?? y1, y1)) : 0;
  const bottom = band ? y(Math.max(band.low ?? y0, y0)) : 0;
  const edge = (v: number | null | undefined) => v != null && v >= y0 && v <= y1;

  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="block h-auto w-full" aria-hidden="true">
      {band && bottom > top && <rect x={L} y={top} width={W - R - L} height={bottom - top} className="fill-band print:fill-[#e6e6e6]" />}
      {[band?.low, band?.high].map((v, i) => edge(v) && (
        <g key={i}>
          <line x1={L} x2={W - R} y1={y(v!)} y2={y(v!)} strokeWidth="1" strokeDasharray="3 3" className="stroke-within print:stroke-black" />
          <text x={W - R + 4} y={y(v!) + 4} fontSize="11" className="fill-muted print:fill-black">{formatNumber(v!)}</text>
        </g>
      ))}
      {xy.length > 1 && <polyline points={xy.map((p) => p.join(",")).join(" ")} fill="none" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" className="stroke-petrol print:stroke-black" />}
      {xy.map(([cx, cy], i) => {
        const outside = points[i].position === "above" || points[i].position === "below";
        const last = i === xy.length - 1;
        return <circle key={points[i].resultId} cx={cx} cy={cy} r={last ? 5 : 3.5} strokeWidth="2"
          className={`stroke-petrol print:stroke-black ${outside ? "fill-white" : "fill-petrol print:fill-black"}`} />;
      })}
    </svg>
  );
}
