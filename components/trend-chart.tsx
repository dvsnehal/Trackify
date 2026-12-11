"use client";

import { useState } from "react";
import { CartesianGrid, Line, LineChart, ReferenceArea, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { formatDate, formatMonth, formatNumber } from "@/lib/format";
import { yDomain, type Threshold } from "@/lib/domain/trends";

export type ChartPoint = { t: number; date: string; value: number; lab: string | null; label: string; range: string | null }; // range: printed on THAT report
export type ChartEvent = { t: number; label: string };

const INK = "#0e2730", MUTED = "#4b6068", LINE = "#0c3b4a", BAND = "#d9efeb", BAND_EDGE = "#0b6e66", GRID = "#e2e9ea", EVENT = "#8f4700";

function Tip({ active, payload, unit }: { active?: boolean; payload?: { payload: ChartPoint }[]; unit: string | null }) {
  const p = active ? payload?.[0]?.payload : undefined;
  if (!p) return null;
  return (
    <div className="rounded-field border border-track bg-white px-3 py-2 text-sm shadow-[0_4px_14px_rgba(14,39,48,0.14)]">
      <p className="font-display text-lg font-bold leading-tight text-ink">{p.label}{unit ? <span className="font-sans text-sm font-normal text-muted"> {unit}</span> : null}</p>
      <p className="text-muted">{formatDate(p.date)}{p.lab ? ` · ${p.lab}` : ""}</p>
      <p className="text-muted">Range on this report: {p.range ?? "none printed"}</p>
    </div>
  );
}

const WINDOWS = [["6m", "6 months", 183], ["1y", "1 year", 366], ["all", "All", Infinity]] as const;
const DAY = 86_400_000;

// One series, so no legend: the page title names it. The shaded band is the range printed on the
// latest report (§5.3); each point's own report range is in its tooltip. Labelled threshold lines
// come from the report's own text (lib/domain/trends.ts parseThresholds). Every value is also in
// the table under the chart (§8.5).
export function TrendChart({ points: all, events, band, thresholds = [], unit, name }:
  { points: ChartPoint[]; events: ChartEvent[]; band: { low: number | null; high: number | null } | null; thresholds?: Threshold[]; unit: string | null; name: string }) {
  const [{ win, since }, setWindow] = useState<{ win: (typeof WINDOWS)[number][0]; since: number }>({ win: "all", since: -Infinity });
  const points = all.filter((p) => p.t >= since);
  const toggle = (
    <div role="group" aria-label="Time window" className="mb-2 flex gap-1">
      {WINDOWS.map(([id, label, days]) => (
        <button key={id} type="button" aria-pressed={id === win} onClick={() => setWindow({ win: id, since: Date.now() - days * DAY })}
          className={`min-h-10 rounded-full border-2 px-3 text-sm font-semibold ${id === win ? "border-petrol bg-petrol text-white" : "border-track text-ink hover:border-petrol"}`}>{label}</button>
      ))}
    </div>
  );
  if (points.length === 0) return <>{toggle}<p className="py-10 text-center text-muted">No results in this period. Choose &ldquo;All&rdquo; to see every result.</p></>;

  const edges = [band?.low, band?.high, ...thresholds.map((x) => x.value)].filter((e): e is number => e != null);
  const [lo, hi] = yDomain(points.map((p) => p.value), edges);
  // The axis IS the fitted domain (no snapping out to a round number, which pulled Vitamin D back to 0).
  // Ticks sit on "nice" steps (1, 2, 2.5, 5 x 10^n) inside it, so the labels are numbers people expect.
  const rough = (hi - lo) / 4;
  const mag = 10 ** Math.floor(Math.log10(rough));
  const step = [1, 2, 2.5, 5, 10].map((m) => m * mag).find((x) => x >= rough)!;
  const [yMin, yMax] = [lo, hi];
  const ticks = Array.from({ length: Math.floor(hi / step) - Math.ceil(lo / step) + 1 }, (_, i) => Number(((Math.ceil(lo / step) + i) * step).toPrecision(10)));
  const tMin = points[0].t, tMax = points[points.length - 1].t;
  const tPad = (tMax - tMin || DAY * 30) * 0.06;
  const shown = events.filter((e) => e.t >= tMin - tPad && e.t <= tMax + tPad);
  const last = points[points.length - 1];

  return (
    <>{toggle}
    <div className="h-[300px] w-full md:h-[360px]" role="img" aria-label={`Line chart of ${name} from ${formatDate(points[0].date)} to ${formatDate(last.date)}. All values are in the table below.`}>
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={points} margin={{ top: 34, right: 44, bottom: 6, left: 0 }} accessibilityLayer={false}>
          <CartesianGrid vertical={false} stroke={GRID} />
          {band && (
            <ReferenceArea y1={band.low ?? yMin} y2={band.high ?? yMax} fill={BAND} fillOpacity={1} stroke="none" ifOverflow="hidden"
              label={{ value: "Range on your latest report", position: "insideBottomLeft", fill: MUTED, fontSize: 12, offset: 8 }} />
          )}
          {band?.high != null && <ReferenceLine y={band.high} stroke={BAND_EDGE} strokeDasharray="2 4" label={{ value: formatNumber(band.high), position: "right", fill: MUTED, fontSize: 12 }} />}
          {thresholds.map((x) => (
            <ReferenceLine key={`${x.value}-${x.side}`} y={x.value} stroke={BAND_EDGE} strokeDasharray="2 4" ifOverflow="hidden"
              label={{ value: x.label, position: x.side === "below" ? "insideBottomLeft" : "insideTopLeft", fill: MUTED, fontSize: 12 }} />
          ))}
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
    </>
  );
}
