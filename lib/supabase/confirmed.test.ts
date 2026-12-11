import { describe, expect, it } from "vitest";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { buildSeries } from "./confirmed";

// §5.8 / §8.3 acceptance: no path by which a draft value reaches charts, summaries, exports or the
// doctor sheet. Draft rows live in `test_results`; only the Confirm flow may touch that table.
// Everything else must go through the `confirmed_results` view (lib/supabase/confirmed.ts).
const MAY_TOUCH_DRAFTS = [
  "app/actions/reports.ts", // save edits, add/delete rows, confirm
  "app/(app)/reports/[id]/confirm/page.tsx", // the Confirm screen itself
  "lib/reports/process.ts", // inserts draft rows after extraction
];

function* sources(dir: string): Generator<string> {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) yield* sources(p);
    else if (/\.(ts|tsx)$/.test(name) && !name.endsWith(".test.ts") && name !== "database.types.ts") yield p;
  }
}

describe("draft isolation", () => {
  it("only the Confirm flow reads or writes test_results", () => {
    const offenders = ["app", "lib", "components"].flatMap((d) => [...sources(d)])
      .filter((f) => /from\(\s*["']test_results["']\s*\)/.test(readFileSync(f, "utf8")))
      .filter((f) => !MAY_TOUCH_DRAFTS.includes(f));
    expect(offenders).toEqual([]);
  });
  it("the view the app reads filters on both statuses", () => {
    const sql = readFileSync("supabase/migrations/20261114000100_schema.sql", "utf8");
    expect(sql).toMatch(/create view public\.confirmed_results with \(security_invoker = true\)[\s\S]*r\.status = 'confirmed' and rep\.status = 'confirmed'/);
  });
});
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
