import { describe, expect, it } from "vitest";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";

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
