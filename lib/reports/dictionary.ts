import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/supabase/database.types";
import type { Dictionary } from "./pipeline";

export type TestDefinition = Database["public"]["Tables"]["test_definitions"]["Row"];

// The alias table is shared by every tenant, and its AI rows come from text printed on uploaded
// PDFs. So only curated ("seed") aliases and ones a person has confirmed count as exact matches.
// - `aiSuggestions`: unverified AI mappings. Applied, but always flagged for the user to check.
// - `askedAndUnknown`: names the AI was asked about and did not recognise (null test_id).
export async function loadDictionary(supabase: SupabaseClient<Database>): Promise<Dictionary & { definitions: TestDefinition[]; aiSuggestions: Map<string, string>; askedAndUnknown: Set<string> }> {
  const [defs, aliases, convs] = await Promise.all([
    supabase.from("test_definitions").select("*").order("category").order("canonical_name"),
    supabase.from("test_aliases").select("alias_normalized, test_id, source, verified").limit(5000),
    supabase.from("unit_conversions").select("test_id, from_unit, factor, offset"),
  ]);
  if (defs.error || aliases.error || convs.error) throw new Error("dictionary_unavailable");
  const conversions: Dictionary["conversions"] = new Map();
  for (const c of convs.data) {
    conversions.set(c.test_id, [...(conversions.get(c.test_id) ?? []), { from_unit: c.from_unit, factor: Number(c.factor), offset: Number(c.offset) }]);
  }
  return {
    definitions: defs.data,
    tests: new Map(defs.data.map((d) => [d.id, d])),
    aliases: new Map(aliases.data.flatMap((a) => (a.test_id && (a.source === "seed" || a.verified) ? [[a.alias_normalized, a.test_id] as [string, string]] : []))),
    aiSuggestions: new Map(aliases.data.flatMap((a) => (a.test_id && a.source !== "seed" && !a.verified ? [[a.alias_normalized, a.test_id] as [string, string]] : []))),
    askedAndUnknown: new Set(aliases.data.filter((a) => !a.test_id).map((a) => a.alias_normalized)),
    conversions,
  };
}
