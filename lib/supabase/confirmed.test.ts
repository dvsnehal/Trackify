import { describe, expect, it } from "vitest";
import { buildSeries } from "./confirmed";

const row = (report_id: string, report_date: string, value: string, id: string) => ({
  id, report_id, report_date, test_id: "tp", original_name: "TOTAL PROTEIN", value_raw: value, value_numeric: Number(value),
  value_canonical: Number(value), unit_raw: "g/dL", unit_canonical: "g/dL", comparator: null, value_text: null,
  ref_low: 6.6, ref_high: 8.7, ref_text: "6.6-8.7", lab_name: "Lab",
}) as unknown as Parameters<typeof buildSeries>[0][number];

describe("buildSeries", () => {
  it("a test printed in two panels of one report counts once, so 'since last time' compares reports", () => {
    const [s] = buildSeries(
      [row("r1", "2026-06-23", "6.7", "a"), row("r1", "2026-06-23", "6.7", "b"), row("r2", "2026-09-24", "6.8", "c"), row("r2", "2026-09-24", "6.8", "d")],
      [{ id: "tp", canonical_name: "Total Protein", category: "LFT", plain_description: null }],
    );
    expect(s.points.map((p) => p.resultId)).toEqual(["a", "c"]);
    expect(s.previous?.value).toBe(6.7);
  });
});
