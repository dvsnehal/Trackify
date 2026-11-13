import { direction, rangePosition, type Direction, type Position } from "./trends";
import type { Comparator } from "@/lib/normalize/values";

// A confirmed result, as read from the confirmed_results view. Never build these from drafts.
export type ConfirmedResult = {
  report_id: string;
  test_id: string | null;
  name: string; // canonical short name, or the original name when unmapped
  value: number | null; // canonical value
  comparator: Comparator | null;
  unit: string | null;
  ref_low: number | null;
  ref_high: number | null;
  date: string; // ISO yyyy-mm-dd
};

export type Change = {
  test_id: string;
  name: string;
  unit: string | null;
  previous: number;
  previous_date: string;
  current: number;
  current_date: string;
  direction: Direction;
  position: Position | null;
  ref_low: number | null;
  ref_high: number | null;
};

export type SummaryFacts = {
  report_date: string;
  changes: Change[];
  first_time: { name: string; value: number | null; unit: string | null; position: Position | null; ref_low: number | null; ref_high: number | null }[];
  not_in_this_report: string[]; // tests on the previous report that this one does not have
};

// `current` = the results of the report just confirmed. `history` = every earlier confirmed
// result for the same profile (any order). Pure and deterministic: the AI never computes these.
export function computeFacts(current: ConfirmedResult[], history: ConfirmedResult[]): SummaryFacts {
  const reportDate = current[0]?.date ?? "";
  const earlier = history
    .filter((h) => h.date < reportDate)
    .sort((a, b) => (a.date < b.date ? 1 : -1)); // newest first
  const facts: SummaryFacts = { report_date: reportDate, changes: [], first_time: [], not_in_this_report: [] };

  for (const r of current) {
    if (!r.test_id) continue;
    const position = rangePosition(r.value, r.comparator, r.ref_low, r.ref_high);
    // only compare like with like: same test, same unit, plain numbers on both sides
    const prev = earlier.find((h) => h.test_id === r.test_id);
    if (prev && prev.value !== null && r.value !== null && prev.unit === r.unit && !prev.comparator && !r.comparator) {
      facts.changes.push({
        test_id: r.test_id, name: r.name, unit: r.unit,
        previous: prev.value, previous_date: prev.date,
        current: r.value, current_date: r.date,
        direction: direction(prev.value, r.value),
        position, ref_low: r.ref_low, ref_high: r.ref_high,
      });
    } else if (!prev) {
      facts.first_time.push({ name: r.name, value: r.value, unit: r.unit, position, ref_low: r.ref_low, ref_high: r.ref_high });
    }
  }

  const lastReportId = earlier[0]?.report_id;
  const have = new Set(current.map((r) => r.test_id));
  facts.not_in_this_report = earlier
    .filter((h) => h.report_id === lastReportId && h.test_id && !have.has(h.test_id))
    .map((h) => h.name);
  return facts;
}
