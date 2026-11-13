// Static SVG trend chart for the direction pages (the product chart in M3 uses Recharts with a
// full hover layer). One series, so no legend: the page title names it.
import { formatDate, formatMonth, formatNumber } from "@/lib/format";
import { trend } from "./data";

export type ChartTheme = {
  line: string; band: string; bandEdge: string; grid: string; text: string; surface: string; event: string;
  font: string; pointRadius?: number;
};

export function TrendChart({ theme, width, className }: { theme: ChartTheme; width: number; className?: string }) {
  const { points, events, test } = trend;
  const height = Math.round(width * (width < 500 ? 0.72 : 0.42));
  const pad = { l: 34, r: 46, t: 34, b: 30 };
  const t0 = Date.parse(points[0].date);
  const t1 = Date.parse(points[points.length - 1].date);
  const yMax = 9;
  const x = (d: string) => pad.l + ((Date.parse(d) - t0) / (t1 - t0)) * (width - pad.l - pad.r);
  const y = (v: number) => pad.t + (1 - v / yMax) * (height - pad.t - pad.b);
  const r = theme.pointRadius ?? 5.5;
  const last = points[points.length - 1];
  const ticks = [0, 3, 6, 9];
  const xLabels = width < 500 ? [points[0], points[2], last] : points;

  return (
    <svg viewBox={`0 0 ${width} ${height}`} className={className} role="img" style={{ fontFamily: theme.font, width: "100%", height: "auto" }}
      aria-label={`${test.name} from ${formatDate(points[0].date)} to ${formatDate(last.date)}. Values are listed in the table below.`}>
      {/* the report's own range */}
      <rect x={pad.l} y={y(test.refHigh!)} width={width - pad.l - pad.r} height={y(test.refLow!) - y(test.refHigh!)} fill={theme.band} />
      <line x1={pad.l} x2={width - pad.r} y1={y(test.refHigh!)} y2={y(test.refHigh!)} stroke={theme.bandEdge} strokeWidth={1} strokeDasharray="2 4" />
      <text x={width - pad.r + 6} y={y(test.refHigh!) + 4} fontSize={11} fill={theme.text}>{formatNumber(test.refHigh!)}</text>
      <text x={pad.l + 6} y={y(test.refLow!) - 7} fontSize={11} fill={theme.text}>Range on your report</text>
      {ticks.map((t) => (
        <g key={t}>
          <line x1={pad.l} x2={width - pad.r} y1={y(t)} y2={y(t)} stroke={theme.grid} strokeWidth={1} />
          <text x={pad.l - 8} y={y(t) + 4} fontSize={11} textAnchor="end" fill={theme.text}>{t}</text>
        </g>
      ))}
      {events.map((e) => (
        <g key={e.date}>
          <line x1={x(e.date)} x2={x(e.date)} y1={pad.t - 6} y2={height - pad.b} stroke={theme.event} strokeWidth={1.5} strokeDasharray="4 4" />
          <text x={x(e.date)} y={pad.t - 14} fontSize={12} fontWeight={600} textAnchor="middle" fill={theme.event}>{e.label}</text>
        </g>
      ))}
      <polyline fill="none" stroke={theme.line} strokeWidth={2} strokeLinejoin="round" strokeLinecap="round"
        points={points.map((p) => `${x(p.date)},${y(p.value)}`).join(" ")} />
      {points.map((p) => (
        <circle key={p.date} cx={x(p.date)} cy={y(p.value)} r={r} fill={theme.line} stroke={theme.surface} strokeWidth={2}>
          <title>{`${formatNumber(p.value)} ${test.unit} on ${formatDate(p.date)}, ${trend.lab}`}</title>
        </circle>
      ))}
      <text x={x(last.date) + 10} y={y(last.value) + 5} fontSize={14} fontWeight={700} fill={theme.text}>{formatNumber(last.value)}</text>
      <text x={x(points[0].date)} y={y(points[0].value) - 12} fontSize={13} fontWeight={600} textAnchor="start" fill={theme.text}>{formatNumber(points[0].value)}</text>
      {xLabels.map((p, i) => (
        <text key={p.date} x={x(p.date)} y={height - 8} fontSize={11} fill={theme.text}
          textAnchor={i === 0 ? "start" : i === xLabels.length - 1 ? "end" : "middle"}>{formatMonth(p.date)}</text>
      ))}
    </svg>
  );
}

// Two fixed-size renderings swapped by CSS, so label sizes stay readable at 360 px and 1280 px.
export function ResponsiveTrendChart({ theme }: { theme: ChartTheme }) {
  return (
    <>
      <div className="md:hidden"><TrendChart theme={theme} width={330} /></div>
      <div className="hidden md:block"><TrendChart theme={theme} width={760} /></div>
    </>
  );
}
