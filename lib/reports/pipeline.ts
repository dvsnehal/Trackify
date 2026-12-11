import type { ExtractedResult } from "@/lib/ai/schemas";
import { groundValue, textIsPrinted } from "@/lib/domain/grounding";
import { lookupAlias, normalizeAlias, type AliasMap } from "@/lib/normalize/alias";
import { normalizeUnit, toCanonical, type Conversion } from "@/lib/normalize/units";
import { parseRange, parseValue } from "@/lib/normalize/values";

// Deterministic post-processing of what the AI returned (§4.3 step 5). Pure: no I/O, so the eval
// script and the app run exactly the same code.

export type DictionaryTest = { id: string; slug: string; canonical_unit: string | null; value_type: string };
export type Dictionary = {
  tests: Map<string, DictionaryTest>; // by id
  aliases: AliasMap;
  conversions: Map<string, Conversion[]>; // by test id
};

export type Attention = "ungrounded" | "in_range" | "elsewhere" | "unmapped" | "unit_unknown" | "low_confidence";

export type DraftRow = {
  test_id: string | null;
  original_name: string;
  section: string | null;
  sort_order: number;
  value_raw: string;
  value_numeric: number | null;
  comparator: "<" | ">" | "<=" | ">=" | null;
  value_text: string | null;
  unit_raw: string | null;
  value_canonical: number | null;
  unit_canonical: string | null;
  ref_low: number | null;
  ref_high: number | null;
  ref_text: string | null;
  lab_flag: "H" | "L" | null;
  page_number: number | null;
  grounding_ok: boolean;
  attention: Attention[];
};

// Value, unit and range for one row. Also used when the user edits a row on the Confirm screen.
export function normaliseValue(
  input: { value: string; unit: string | null; range: string | null }, test: DictionaryTest | null, conversions: Conversion[],
): Pick<DraftRow, "value_numeric" | "comparator" | "value_text" | "value_canonical" | "unit_canonical" | "ref_low" | "ref_high"> & { unitKnown: boolean } {
  const v = parseValue(input.value);
  const range = parseRange(input.range);
  const none = { value_canonical: null, unit_canonical: null, ref_low: null as number | null, ref_high: null as number | null };
  if (v.numeric === null) return { value_numeric: null, comparator: null, value_text: v.text, ...none, unitKnown: true };
  if (!test) {
    // Unmapped test: keep the report's own numbers and unit. Still chartable against itself.
    return { value_numeric: v.numeric, comparator: v.comparator, value_text: null, value_canonical: v.numeric, unit_canonical: input.unit, ref_low: range.low, ref_high: range.high, unitKnown: true };
  }
  const conv = toCanonical(v.numeric, input.unit, test.canonical_unit, conversions);
  if (!conv) return { value_numeric: v.numeric, comparator: v.comparator, value_text: null, ...none, ref_low: range.low, ref_high: range.high, unitKnown: false };
  // the range is in the report's unit too, so it goes through the same conversion as the value
  const lo = range.low === null ? null : toCanonical(range.low, input.unit, test.canonical_unit, conversions)!.value;
  const hi = range.high === null ? null : toCanonical(range.high, input.unit, test.canonical_unit, conversions)!.value;
  return { value_numeric: v.numeric, comparator: v.comparator, value_text: null, value_canonical: conv.value, unit_canonical: conv.unit, ref_low: lo, ref_high: hi, unitKnown: true };
}

// Blood-test aliases must not be applied to another kind of sample: "Protein", "Creatinine" or
// "RBC" under a urine heading are different tests with different scales.
const OTHER_SAMPLE = /\b(urine|urinary|csf|fluid|stool|semen|sputum|24\s*h(ou)?r?s?|spot)\b/i;

export function buildDraftRows(
  extracted: ExtractedResult[], pages: string[], dict: Dictionary,
  aiMapped: Map<string, string | null> = new Map(), // normalised name -> test id chosen by the AI (unverified)
): DraftRow[] {
  const seen = new Set<string>();
  return extracted.flatMap((r, i) => {
    // One test printed twice in the same report (e.g. Total Protein in both the kidney and liver
    // panels) with the same value and unit is one measurement: show it once.
    const same = `${normalizeAlias(r.name)}|${r.value.trim()}|${normalizeUnit(r.unit)}`;
    if (seen.has(same)) return [];
    seen.add(same);
    const attention: Attention[] = [];
    const look = lookupAlias(r.name, dict.aliases);
    let testId: string | null = null;
    if (look.kind === "exact") testId = look.testId;
    else if (look.kind === "suggestion") { testId = look.testId; attention.push("low_confidence"); }
    else {
      testId = aiMapped.get(normalizeAlias(r.name)) ?? null;
      attention.push(testId ? "low_confidence" : "unmapped");
    }
    let test = testId ? dict.tests.get(testId) ?? null : null;
    if (test && OTHER_SAMPLE.test(`${r.section ?? ""} ${r.name}`) && !test.slug.startsWith("urine_")) {
      test = null;
      attention.length = 0;
      attention.push("unmapped");
    }
    const n = normaliseValue({ value: r.value, unit: r.unit, range: r.reference_range }, test, test ? dict.conversions.get(test.id) ?? [] : []);
    if (!n.unitKnown) attention.push("unit_unknown");
    const ground = groundValue(r.value, pages, { page: r.page, name: r.name, rangeText: r.reference_range });
    const grounded = ground.ok;
    // say which check failed: "not in the PDF" is wrong when the number is there but in the range or on another line
    if (!grounded) attention.unshift(ground.reason === "only_in_range" ? "in_range" : ground.reason === "not_near_name" ? "elsewhere" : "ungrounded");
    // a numeric test with a value we could not read as a number, or a unit/range that is not
    // printed on the page (possibly supplied by the model): ask the person to look
    const unreadable = test?.value_type === "numeric" && n.value_numeric === null;
    const notPrinted = !textIsPrinted(r.reference_range, pages, r.page) || (r.unit !== null && !textIsPrinted(r.unit, pages, r.page));
    if ((unreadable || notPrinted) && !attention.includes("low_confidence")) attention.push("low_confidence");
    const { unitKnown: _u, ...values } = n;
    return [{
      test_id: test?.id ?? null, original_name: r.name, section: r.section, sort_order: i, value_raw: r.value, unit_raw: r.unit,
      ref_text: r.reference_range, lab_flag: r.flag, page_number: r.page, grounding_ok: grounded, attention, ...values,
    }];
  });
}

// Names the dictionary could not resolve: the only ones worth an AI mapping call (§8.4).
export function unknownNames(extracted: ExtractedResult[], dict: Dictionary): string[] {
  return [...new Set(extracted.filter((r) => lookupAlias(r.name, dict.aliases).kind === "none").map((r) => r.name))];
}

// Type-ahead on the Confirm screen (panel review): the person types or picks a test. Accept a test
// id, a canonical name (any case) or a curated alias ("Hb"). "" = keep the printed name.
// undefined = nothing we know: the caller asks the person to pick from the list.
export function resolveTestInput(typed: string, definitions: { id: string; canonical_name: string }[], aliases: AliasMap): string | null | undefined {
  const t = typed.trim();
  if (!t) return null;
  return definitions.find((d) => d.id === t || d.canonical_name.toLowerCase() === t.toLowerCase())?.id ?? aliases.get(normalizeAlias(t)) ?? undefined;
}
