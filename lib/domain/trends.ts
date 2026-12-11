import type { Comparator } from "@/lib/normalize/values";

export type Direction = "up" | "down" | "same";
export type Position = "within" | "above" | "below";

export function direction(previous: number, current: number): Direction {
  return current > previous ? "up" : current < previous ? "down" : "same";
}

// Position relative to the range printed on the SAME report (§5.3). No range -> null.
// A value with a comparator ("<0.5") is only placed when the answer is certain.
export function rangePosition(
  value: number | null,
  comparator: Comparator | null,
  low: number | null,
  high: number | null,
): Position | null {
  if (value === null || (low === null && high === null)) return null;
  if (comparator === "<" || comparator === "<=") {
    if (low !== null && (value < low || (value === low && comparator === "<"))) return "below";
    if (low === null && high !== null && value <= high) return "within";
    return null;
  }
  if (comparator === ">" || comparator === ">=") {
    if (high !== null && (value > high || (value === high && comparator === ">"))) return "above";
    if (high === null && low !== null && value >= low) return "within";
    return null;
  }
  if (low !== null && value < low) return "below";
  if (high !== null && value > high) return "above";
  // One-sided range ("< 200", "up to 200", "> 40") and the value sits exactly on the bound:
  // whether that counts as inside depends on wording we do not keep. Say nothing.
  if ((low === null || high === null) && (value === low || value === high)) return null;
  return "within";
}

// ---- Dashboard and chart helpers (pure; tested in trend-view.test.ts) ----

export type SortMode = "changed" | "outside" | "az" | "group";
export const SORT_MODES: SortMode[] = ["group", "changed", "outside", "az"]; // first = default (panels, ruled by the panel review)

type Sortable = { name: string; category: string; latest: { position: Position | null; value: number | null }; previous: { value: number | null } | null };

// Signed % change from the previous comparable result. null when there is nothing to compare.
export function pctChange(s: Pick<Sortable, "latest" | "previous">): number | null {
  const a = s.previous?.value, b = s.latest.value;
  if (a == null || b == null) return null;
  if (a === 0) return b === 0 ? 0 : Infinity;
  return ((b - a) / Math.abs(a)) * 100;
}

const byName = (a: Sortable, b: Sortable) => a.name.localeCompare(b.name);
const outsideRank = (p: Position | null) => (p === "above" || p === "below" ? 0 : p === "within" ? 1 : 2);

// "changed": largest |% change| first, tests with one result last. "outside": outside the report's
// range first. "group": by the dictionary's category, "Other" last. Ties fall back to A–Z.
export function sortSeries<T extends Sortable>(list: T[], mode: SortMode): T[] {
  const sorted = [...list];
  if (mode === "changed") {
    const mag = (s: T) => { const p = pctChange(s); return p === null ? -1 : Math.abs(p); };
    return sorted.sort((a, b) => mag(b) - mag(a) || byName(a, b));
  }
  if (mode === "outside") return sorted.sort((a, b) => outsideRank(a.latest.position) - outsideRank(b.latest.position) || byName(a, b));
  if (mode === "group") {
    const rank = (c: string) => (c === "Other" ? "￿" : c);
    return sorted.sort((a, b) => rank(a.category).localeCompare(rank(b.category)) || byName(a, b));
  }
  return sorted.sort(byName);
}

// Y-axis domain fitted to the data with ~10% padding; zero is not forced. A printed range edge is
// included only when it is within one data-span of the values, so a far edge (Vitamin D 11–26
// against 30–100: the 100) does not flatten the line. Never below 0 for non-negative data.
export function yDomain(values: number[], edges: number[]): [number, number] {
  let lo = Math.min(...values), hi = Math.max(...values);
  const reach = hi - lo || Math.abs(hi) * 0.1 || 1;
  for (const e of edges) if (e >= lo - reach && e <= hi + reach) { lo = Math.min(lo, e); hi = Math.max(hi, e); }
  const pad = (hi - lo || Math.abs(hi) * 0.1 || 1) * 0.1;
  const floor = values.every((v) => v >= 0) && edges.every((e) => e >= 0) ? 0 : -Infinity;
  return [Math.max(floor, lo - pad), hi + pad];
}

// Units of numeric results that differ from the series unit (those are kept off the line).
export function unitMismatches(points: { value: number | null; unit: string | null }[], unit: string | null): string[] {
  return [...new Set(points.filter((p) => p.value !== null && p.unit !== unit).map((p) => p.unit ?? "no unit"))];
}

export type Threshold = { value: number; label: string; side: "below" | "above" };

// "Non-diabetic < 5.7 / Pre-diabetic 5.7 - 6.4 / Diabetic >= 6.5" -> labelled lines. The label is
// the report's own wording for that segment, placed on the side of the line the segment covers.
// Anything that does not parse cleanly returns null and the text is shown as printed.
export function parseThresholds(text: string | null): Threshold[] | null {
  const parts = (text ?? "").split(/\s*[/;\n]\s*/).filter(Boolean);
  if (parts.length < 2) return null;
  const num = String.raw`(\d+(?:\.\d+)?)`;
  const out: Threshold[] = [];
  for (const part of parts) {
    const seg = part.trim();
    const one = seg.match(new RegExp(String.raw`^([A-Za-z][A-Za-z \-]*?)\s*(<=|>=|<|>|≤|≥)\s*${num}$`));
    const two = seg.match(new RegExp(String.raw`^([A-Za-z][A-Za-z \-]*?)\s*${num}\s*[-–]\s*${num}$`));
    if (one) out.push({ value: Number(one[3]), label: seg, side: one[2].startsWith("<") || one[2] === "≤" ? "below" : "above" });
    else if (two && Number(two[2]) < Number(two[3])) out.push({ value: Number(two[2]), label: seg, side: "above" });
    else return null;
  }
  return out;
}

// The most recent confirmed result on or before `onOrBefore` (the new report's date); with no
// date, the most recent of all. `points` must be oldest first.
export function previousResult<P extends { date: string }>(points: P[], onOrBefore: string | null): P | null {
  const eligible = onOrBefore ? points.filter((p) => p.date <= onOrBefore) : points;
  return eligible[eligible.length - 1] ?? null;
}

// More than 3x or less than 1/3 of the last value: worth checking against the PDF for a misread.
export function bigChange(next: number, last: number): boolean {
  return last > 0 && next >= 0 && (next > last * 3 || next < last / 3);
}

// Panel ruling M3 (replaces the vetoed "why might this have changed?"): dated facts only, no causal
// words. For the period from this test's previous result to its latest one: notes recorded in that
// period, and other tests whose latest result is on the same date and differs from their previous.
type Around = { key: string; name: string; unit: string | null; latest: { date: string; value: number | null }; previous: { date: string; value: number | null } | null };
export function aroundThisTime<S extends Around>(target: S, all: S[], notes: { event_date: string; label: string }[]) {
  if (!target.previous) return null;
  const from = target.previous.date, to = target.latest.date;
  return {
    from, to,
    notes: notes.filter((n) => n.event_date > from && n.event_date <= to),
    others: all.filter((s) => s.key !== target.key && s.latest.date === to && s.previous && s.latest.value !== null && s.previous.value !== s.latest.value),
  };
}
