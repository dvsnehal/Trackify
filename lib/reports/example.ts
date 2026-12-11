import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/supabase/database.types";
import { buildSeries, type Series } from "@/lib/supabase/confirmed";
import { loadDictionary } from "./dictionary";
import { normaliseValue } from "./pipeline";
import S01 from "@/fixtures/synthetic/S01.truth.json";
import S02 from "@/fixtures/synthetic/S02.truth.json";
import S03 from "@/fixtures/synthetic/S03.truth.json";
import S04 from "@/fixtures/synthetic/S04.truth.json";
import S05 from "@/fixtures/synthetic/S05.truth.json";

// Panel ruling M7: a read-only example built ONLY from the committed synthetic fixtures (made-up
// people and values; ranges are the ones printed on those synthetic PDFs). Nothing is written to
// the database, so it can never appear in the switcher, exports, shares or the doctor sheet.
type Truth = { fixture: string; lab_name: string; report_date: string; results: { name: string; value: string; unit: string | null; range: string | null; slug: string | null }[] };
export const EXAMPLE_NAME = "Meena (example)";

export async function exampleSeries(supabase: SupabaseClient<Database>): Promise<Series[]> {
  const dict = await loadDictionary(supabase); // shared reference data, not anyone's results
  const bySlug = new Map(dict.definitions.map((d) => [d.slug, d]));
  const rows = ([S01, S02, S03, S04, S05] as Truth[]).flatMap((t) => t.results.map((r, i) => {
    const def = r.slug ? bySlug.get(r.slug) : undefined;
    const test = def ? dict.tests.get(def.id) ?? null : null;
    const n = normaliseValue({ value: r.value, unit: r.unit, range: r.range }, test, test ? dict.conversions.get(test.id) ?? [] : []);
    const { unitKnown: _u, ...v } = n;
    return {
      ...v, id: `${t.fixture}-${i}`, report_id: `example-${t.fixture}`, profile_id: "example", report_date: t.report_date, collected_at: null,
      lab_name: t.lab_name, test_id: def?.id ?? null, original_name: r.name, value_raw: r.value, unit_raw: r.unit, ref_text: r.range,
      attention: [], created_at: t.report_date, updated_at: t.report_date, edited_by_user: false, grounding_ok: true, lab_flag: null,
      original_ai_value: null, page_number: null, section: null, sort_order: i, status: "confirmed",
    };
  }));
  return buildSeries(rows, dict.definitions);
}
