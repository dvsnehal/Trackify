"use client";

import { CartesianGrid, Line, LineChart, ReferenceArea, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { formatDate, formatMonth, formatNumber } from "@/lib/format";

export type ChartPoint = { t: number; date: string; value: number; lab: string | null; label: string };
export type ChartEvent = { t: number; label: string };

const INK = "#0e2730", MUTED = "#4b6068", LINE = "#0c3b4a", BAND = "#d9efeb", BAND_EDGE = "#0b6e66", GRID = "#e2e9ea", EVENT = "#8f4700";

function Tip({ active, payload, unit }: { active?: boolean; payload?: { payload: ChartPoint }[]; unit: string | null }) {
  const p = active ? payload?.[0]?.payload : undefined;
  if (!p) return null;
  return (
    <div className="rounded-field border border-track bg-white px-3 py-2 text-sm shadow-[0_4px_14px_rgba(14,39,48,0.14)]">
      <p className="font-display text-lg font-bold leading-tight text-ink">{p.label}{unit ? <span className="font-sans text-sm font-normal text-muted"> {unit}</span> : null}</p>
      <p className="text-muted">{formatDate(p.date)}{p.lab ? ` · ${p.lab}` : ""}</p>
    </div>
  );
}

// One series, so no legend: the page title names it. The shaded band is the range printed on the
// latest report (§5.3). Every value is also in the table under the chart (§8.5).
export function TrendChart({ points, events, band, unit, name }:
  { points: ChartPoint[]; events: ChartEvent[]; band: { low: number | null; high: number | null } | null; unit: string | null; name: string }) {
  const values = points.map((p) => p.value);
  const lo = Math.min(...values, band?.low ?? Infinity);
  const hi = Math.max(...values, band?.high ?? -Infinity);
  // Round the axis to "nice" steps (1, 2, 2.5, 5 x 10^n) so the labels are numbers people expect.
  const pad = (hi - lo || Math.abs(hi) || 1) * 0.15;
  const rough = (hi - lo + 2 * pad) / 4;
  const mag = 10 ** Math.floor(Math.log10(rough));
  const step = [1, 2, 2.5, 5, 10].map((m) => m * mag).find((x) => x >= rough)!;
  const yMin = Math.max(lo >= 0 ? 0 : -Infinity, Math.floor((lo - pad) / step) * step);
  const yMax = Math.ceil((hi + pad) / step) * step;
  const ticks = Array.from({ length: Math.round((yMax - yMin) / step) + 1 }, (_, i) => Number((yMin + i * step).toPrecision(10)));
  const tMin = points[0].t, tMax = points[points.length - 1].t;
  const tPad = (tMax - tMin || 86_400_000 * 30) * 0.06;
  const shown = events.filter((e) => e.t >= tMin - tPad && e.t <= tMax + tPad);
  const last = points[points.length - 1];

  return (
    <div className="h-[300px] w-full md:h-[360px]" role="img" aria-label={`Line chart of ${name} from ${formatDate(points[0].date)} to ${formatDate(last.date)}. All values are in the table below.`}>
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={points} margin={{ top: 34, right: 44, bottom: 6, left: 0 }} accessibilityLayer={false}>
          <CartesianGrid vertical={false} stroke={GRID} />
          {band && (
            <ReferenceArea y1={band.low ?? yMin} y2={band.high ?? yMax} fill={BAND} fillOpacity={1} stroke="none" ifOverflow="hidden"
              label={{ value: "Range on your latest report", position: "insideBottomLeft", fill: MUTED, fontSize: 12, offset: 8 }} />
          )}
          {band?.high != null && <ReferenceLine y={band.high} stroke={BAND_EDGE} strokeDasharray="2 4" label={{ value: formatNumber(band.high), position: "right", fill: MUTED, fontSize: 12 }} />}
          {band?.low != null && <ReferenceLine y={band.low} stroke={BAND_EDGE} strokeDasharray="2 4" label={{ value: formatNumber(band.low), position: "right", fill: MUTED, fontSize: 12 }} />}
          <XAxis dataKey="t" type="number" scale="time" domain={[tMin - tPad, tMax + tPad]} tickFormatter={(t: number) => formatMonth(new Date(t))}
            tick={{ fill: MUTED, fontSize: 12 }} tickLine={false} axisLine={{ stroke: GRID }} minTickGap={40} />
          <YAxis domain={[yMin, yMax]} ticks={ticks} tickFormatter={(v: number) => formatNumber(v)} tick={{ fill: MUTED, fontSize: 12 }} tickLine={false} axisLine={false} width={44} />
          {shown.map((e) => (
            <ReferenceLine key={`${e.t}-${e.label}`} x={e.t} stroke={EVENT} strokeWidth={1.5} strokeDasharray="4 4"
              label={{ value: e.label.length > 22 ? `${e.label.slice(0, 21)}…` : e.label, position: "top", fill: EVENT, fontSize: 12, fontWeight: 600 }} />
          ))}
          <Tooltip content={<Tip unit={unit} />} cursor={{ stroke: MUTED, strokeWidth: 1 }} />
          <Line dataKey="value" stroke={LINE} strokeWidth={2} isAnimationActive={false}
            dot={{ r: 6, fill: LINE, stroke: "#fff", strokeWidth: 2 }} activeDot={{ r: 8, fill: LINE, stroke: "#fff", strokeWidth: 2 }}
            label={({ x, y, index }: { x?: number | string; y?: number | string; index?: number }) =>
              index === points.length - 1 ? <text x={Number(x) + 12} y={Number(y) + 5} fill={INK} fontSize={14} fontWeight={700}>{last.label}</text> : <g />
            } />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}
