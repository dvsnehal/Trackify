import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "./database.types";
import { direction, rangePosition, type Direction, type Position } from "@/lib/domain/trends";
import type { ConfirmedResult } from "@/lib/domain/facts";
import { normalizeAlias } from "@/lib/normalize/alias";
import type { Comparator } from "@/lib/normalize/values";

// THE read path for trends, summaries, the doctor sheet and exports (§5.8). It reads the
// `confirmed_results` view, which only contains confirmed values on confirmed reports. Nothing
// outside the Confirm flow may read `test_results` directly (lib/supabase/confirmed.test.ts).

export type Point = {
  resultId: string;
  reportId: string;
  date: string;
  lab: string | null;
  value: number | null; // in the series unit when `comparable`
  comparator: Comparator | null;
  text: string | null; // qualitative result
  unit: string | null;
  refLow: number | null;
  refHigh: number | null;
  refText: string | null;
  rawValue: string;
  rawUnit: string | null;
  position: Position | null; // against the range printed on the SAME report
  comparable: boolean; // numeric and in the same unit as the latest result: safe to chart and compare
  converted: boolean; // shown in a different unit from the one printed
};

export type Series = {
  key: string; // URL-safe id: the test id, or a slug of the printed name for unmapped tests
  testId: string | null;
  name: string;
  category: string;
  description: string | null;
  unit: string | null;
  points: Point[]; // oldest first
  latest: Point;
  previous: Point | null; // the comparable result before the latest
  direction: Direction | null;
};

export async function getSeries(supabase: SupabaseClient<Database>, profileId: string): Promise<Series[]> {
  const [{ data: rows, error }, { data: defs }] = await Promise.all([
    supabase.from("confirmed_results").select("*").eq("profile_id", profileId).order("report_date").order("created_at"),
    supabase.from("test_definitions").select("id, canonical_name, category, plain_description"),
  ]);
  if (error) throw new Error("results_unavailable");
  return buildSeries(rows ?? [], defs ?? []);
}

type Def = { id: string; canonical_name: string; category: string; plain_description: string | null };
type ResultRow = Database["public"]["Views"]["confirmed_results"]["Row"];

// Pure: rows (oldest first) -> one series per test. Also used by the read-only example space.
export function buildSeries(rows: ResultRow[], defs: Def[]): Series[] {
  const defById = new Map(defs.map((d) => [d.id, d]));
  const groups = new Map<string, Series>();
  for (const r of rows) {
    const def = r.test_id ? defById.get(r.test_id) : undefined;
    const key = r.test_id ?? `n-${normalizeAlias(r.original_name ?? "").replace(/ /g, "-")}`;
    const comparator = r.comparator as Comparator | null;
    const point: Point = {
      resultId: r.id!, reportId: r.report_id!, date: r.report_date!, lab: r.lab_name,
      value: r.value_canonical === null ? null : Number(r.value_canonical), comparator, text: r.value_text,
      unit: r.value_canonical === null ? r.unit_raw : r.unit_canonical,
      refLow: r.ref_low === null ? null : Number(r.ref_low), refHigh: r.ref_high === null ? null : Number(r.ref_high), refText: r.ref_text,
      rawValue: r.value_raw!, rawUnit: r.unit_raw, position: null, comparable: false,
      converted: r.value_canonical !== null && r.value_numeric !== null && Number(r.value_canonical) !== Number(r.value_numeric),
    };
    point.position = rangePosition(point.value, comparator, point.refLow, point.refHigh);
    const s = groups.get(key);
    // The same test printed in two panels of one report (e.g. Total Protein in KFT and LFT) is one measurement.
    if (s?.points.some((p) => p.reportId === point.reportId && p.rawValue === point.rawValue && p.rawUnit === point.rawUnit)) continue;
    if (s) s.points.push(point);
    else groups.set(key, { key, testId: r.test_id, name: def?.canonical_name ?? r.original_name!, category: def?.category ?? "Other", description: def?.plain_description ?? null, unit: null, points: [point], latest: point, previous: null, direction: null });
  }
  for (const s of groups.values()) {
    s.latest = s.points[s.points.length - 1];
    s.unit = s.latest.unit;
    for (const p of s.points) p.comparable = p.value !== null && p.unit === s.unit;
    const plain = s.points.filter((p) => p.comparable && !p.comparator);
    const i = plain.indexOf(s.latest);
    s.previous = i > 0 ? plain[i - 1] : null;
    s.direction = s.previous && s.latest.value !== null ? direction(s.previous.value!, s.latest.value) : null;
  }
  return [...groups.values()];
}

// Flat rows in the shape lib/domain/facts.ts expects. Tests that are not in the dictionary get a
// null test_id, which keeps them OUT of summaries: their name is free text from a PDF or typed by
// a user, and summaries must only ever contain curated names.
export function toFactRows(series: Series[]): ConfirmedResult[] {
  return series.flatMap((s) => s.points.map((p) => ({
    report_id: p.reportId, test_id: s.testId, name: s.name, value: p.comparable ? p.value : null, comparator: p.comparator,
    unit: s.unit, ref_low: p.refLow, ref_high: p.refHigh, date: p.date,
  })));
}
