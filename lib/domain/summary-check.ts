import type { Change, SummaryFacts } from "./facts";
import { formatDate, formatNumber } from "@/lib/format";

// Post-check for AI-phrased summaries (§5.4), rebuilt after the independent review showed a
// banned-word list plus "no new numbers" could be defeated (swapped values, inverted direction,
// advice with no banned word, numbers as words, non-ASCII digits).
//
// This is an ALLOW-list and a structural check:
//   1. Every word must come from the facts themselves (test names, units) or a small fixed
//      vocabulary of neutral words. Anything else, in any language or script, is rejected.
//   2. Every sentence is about exactly one test (or carries no numbers at all), and the numbers
//      said about a test must be exactly that test's numbers, in the template's order.
//   3. The direction and range-position words used for a test must match its facts.
// Failing any of these falls back to the deterministic template.

export const MAX_SUMMARY_CHARS = 700;
export const MAX_SUMMARY_SENTENCES = 6;

const VOCAB = new Set(
  ("a an and are as at been between both but by compared earlier first for from has have in is it its last latest not now of on one other " +
    "previous printed range record report reports result results same since stayed still test tests than that the there these this time to " +
    "unchanged value was were while with your went up down rose fell increased decreased higher lower within above below also more no new " +
    "jan feb mar apr may jun jul aug sep oct nov dec").split(" "),
);
const UP = ["up", "rose", "increased", "higher"], DOWN = ["down", "fell", "decreased", "lower"], SAME = ["same", "unchanged", "stayed"];
const POSITIONS = ["within", "above", "below"];

const words = (s: string) => s.toLowerCase().match(/[a-z]+/g) ?? [];
const numbers = (s: string) => (s.match(/\d+(?:,\d+)*(?:\.\d+)?/g) ?? []).map((n) => String(Number(n.replace(/,/g, ""))));

// The number sequences a sentence group about one test may contain: its values, optionally
// followed by the earlier date, optionally followed by the report's range. Nothing else.
function allowedSequences(c: Change): string[] {
  const values = numbers((c.direction === "same" ? [c.current] : [c.previous, c.current]).map(formatNumber).join(" "));
  const date = numbers(formatDate(c.previous_date));
  const range = c.position ? numbers([c.ref_low, c.ref_high].filter((n): n is number => n !== null).map(formatNumber).join(" ")) : [];
  return [values, [...values, ...date], [...values, ...range], [...values, ...date, ...range]].map((x) => x.join(","));
}

export type PostCheck = { ok: true } | { ok: false; reason: "length" | "script" | "vocabulary" | "numbers" | "direction" | "position" };

export function postCheckSummary(text: string, facts: SummaryFacts): PostCheck {
  const t = text.trim();
  const sentences = t.split(/[.!?]+(?=\s|[A-Z]|$)/).map((s) => s.trim()).filter(Boolean);
  if (!t || t.length > MAX_SUMMARY_CHARS || sentences.length > MAX_SUMMARY_SENTENCES) return { ok: false, reason: "length" };
  // plain ASCII plus the few punctuation marks the template uses: no other scripts, no other digits
  if (/[^\x20-\x7E–—’µ]/.test(t)) return { ok: false, reason: "script" };

  const names = [...facts.changes.map((c) => c.name), ...facts.first_time.map((f) => f.name), ...facts.not_in_this_report];
  const allowed = new Set([...VOCAB, ...names.flatMap(words), ...facts.changes.flatMap((c) => words(c.unit ?? ""))]);
  if (words(t).some((w) => !allowed.has(w))) return { ok: false, reason: "vocabulary" };

  // Attribute each sentence to the test it names. "It is ..." follows the previous sentence's test.
  const said = new Map<Change, string>();
  let current: Change | null = null;
  // longest names first, so "HDL Cholesterol" is not mistaken for a mention of "Cholesterol"
  const byLength = [...facts.changes].sort((a, b) => b.name.length - a.name.length);
  for (const sentence of sentences) {
    let rest = sentence.toLowerCase();
    const mentioned: Change[] = [];
    for (const c of byLength) {
      if (rest.includes(c.name.toLowerCase())) { mentioned.push(c); rest = rest.split(c.name.toLowerCase()).join(" "); }
    }
    // digits inside other test names (B12, T3) are not statements about values
    for (const n of names) rest = rest.split(n.toLowerCase()).join(" ");
    const hasNumbers = numbers(rest).length > 0;
    if (mentioned.length > 1 && hasNumbers) return { ok: false, reason: "numbers" }; // two tests, one set of numbers: ambiguous
    if (mentioned.length === 1) current = mentioned[0];
    if (!hasNumbers && !words(rest).some((w) => [...UP, ...DOWN, ...SAME, ...POSITIONS].includes(w))) continue;
    if (mentioned.length === 0 && /^(it|this|that)\b/i.test(sentence) && current) {
      // continuation of the previous test
    } else if (mentioned.length !== 1) {
      // numbers or direction words with no test attached: only pure counts are allowed ("5 other tests ...")
      const counts = new Set([facts.changes.length, facts.first_time.length, facts.not_in_this_report.length, ...Array.from({ length: facts.changes.length + 1 }, (_, i) => i)].map(String));
      if (numbers(rest).some((n) => !counts.has(n)) || words(rest).some((w) => [...UP, ...DOWN, ...POSITIONS].includes(w))) return { ok: false, reason: "numbers" };
      continue;
    }
    said.set(current!, `${said.get(current!) ?? ""} ${rest}`);
  }

  for (const [c, textAbout] of said) {
    if (!allowedSequences(c).includes(numbers(textAbout).join(","))) return { ok: false, reason: "numbers" };
    const w = words(textAbout);
    const right = c.direction === "up" ? UP : c.direction === "down" ? DOWN : SAME;
    const wrong = [UP, DOWN, SAME].filter((g) => g !== right).flat();
    if (!w.some((x) => right.includes(x)) || w.some((x) => wrong.includes(x))) return { ok: false, reason: "direction" };
    const pos = w.filter((x) => POSITIONS.includes(x));
    if (pos.some((x) => x !== c.position)) return { ok: false, reason: "position" };
  }
  return { ok: true };
}
