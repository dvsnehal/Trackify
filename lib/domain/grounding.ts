// Source-grounding check (§4.3): every extracted value must be found in the raw PDF text, on a
// line that also carries part of the test's name. A necessary check, not a sufficient one: it
// catches invented, misread and misplaced values, and a row that fails can never be confirmed
// until the person acts on it. When in doubt it fails, because the cost is only an extra look.

function normalise(s: string): string {
  return s.replace(/,/g, "").replace(/[≤]/g, "<=").replace(/[≥]/g, ">=").replace(/\s+/g, " ").trim().toLowerCase();
}

function escapeRegExp(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function valuePattern(valueRaw: string): RegExp | null {
  const value = normalise(valueRaw).replace(/^([<>]=?)\s+/, "$1");
  if (!value) return null;
  const hasComparator = /^[<>]/.test(value);
  const numeric = /^[<>]?=?\d/.test(value);
  const body = escapeRegExp(value).replace(/^([<>]=?)/, "$1\\s*");
  // - token boundaries: "5" must not match inside "15" or "5.2"
  // - a bare number must not be the tail of "< 0.15" (the comparator was dropped)
  // - a word must not be the tail of "non reactive" / "not detected" (the meaning was flipped)
  const before = numeric ? (hasComparator ? "(?<![\\w.])" : "(?<![\\w.])(?<![<>]=?\\s?)") : "(?<![\\w.])(?<!\\bnon[\\s-]?)(?<!\\bnot\\s)";
  return new RegExp(`${before}${body}(?![\\w]|\\.\\d)`, "g");
}

const nameTokens = (name: string) => name.toLowerCase().split(/[^a-z0-9]+/).filter((t) => t.length >= 2 && !/^\d+$/.test(t));

function isRangeEndpoint(line: string, at: number, len: number): boolean {
  return /^\s*(?:-|–|to)\s*\d/.test(line.slice(at + len)) || /\d\s*(?:-|–|to)\s*$/.test(line.slice(0, at));
}

export type Grounding = { ok: boolean; reason?: "not_found" | "not_near_name" | "only_in_range" };

// `page` is 1-based. When the model names a page, only that page counts; a page that does not
// exist fails. `name` ties the value to its own row; `rangeText` catches a value copied from the
// reference-range column.
export function groundValue(valueRaw: string, pages: string[], opts: { page?: number | null; name?: string; rangeText?: string | null } = {}): Grounding {
  const pattern = valuePattern(valueRaw);
  if (!pattern) return { ok: false, reason: "not_found" };
  if (opts.page && pages[opts.page - 1] === undefined) return { ok: false, reason: "not_found" };
  const scope = opts.page ? [pages[opts.page - 1]] : pages;
  const tokens = opts.name ? nameTokens(opts.name) : [];
  const range = opts.rangeText ? normalise(opts.rangeText) : "";
  const inRangeText = range ? (range.match(pattern)?.length ?? 0) : 0;
  let found = false, nearName = false, inRange = false;
  for (const page of scope) {
    const lines = page.split("\n").map(normalise);
    lines.forEach((line) => {
      const hits = [...line.matchAll(pattern)];
      if (!hits.length) return;
      found = true;
      if (!tokens.length) { nearName = true; return; }
      // The value must share a line with part of its test's name. (A name that wraps keeps its
      // first part on the value's line, so this still holds.)
      if (!tokens.some((t) => new RegExp(`(?<![a-z0-9])${escapeRegExp(t)}(?![a-z0-9])`).test(line))) return;
      // Copies of the value inside the range column don't count. When the whole range is on this
      // line, take its copies off; when it wraps over several lines, only this line's part is
      // here, so drop the hits that are range endpoints ("6.7" in "6.7-8.7" or "4.8-6.7").
      const own = !inRangeText ? hits.length
        : line.includes(range) ? hits.length - inRangeText
        : hits.filter((m) => !isRangeEndpoint(line, m.index!, m[0].length)).length;
      if (own > 0) nearName = true;
      else inRange = true;
    });
  }
  if (!found) return { ok: false, reason: "not_found" };
  if (!nearName) return { ok: false, reason: inRange ? "only_in_range" : "not_near_name" };
  return { ok: true };
}

export function isGrounded(valueRaw: string, pages: string[], page?: number | null, name?: string, rangeText?: string | null): boolean {
  return groundValue(valueRaw, pages, { page, name, rangeText }).ok;
}

// Units and ranges are copied text too. If the model returns one that is not printed on the page
// (for example a "standard" range the report never showed), the row is flagged.
export function textIsPrinted(text: string | null, pages: string[], page?: number | null): boolean {
  if (!text) return true;
  const scope = (page && pages[page - 1] !== undefined ? [pages[page - 1]] : pages).map((p) => normalise(p).replace(/[μµ]/g, "u"));
  const numbers = normalise(text).match(/\d+(?:\.\d+)?/g);
  if (numbers) return numbers.every((n) => scope.some((p) => new RegExp(`(?<![\\d.])${escapeRegExp(n)}(?![\\d]|\\.\\d)`).test(p)));
  const flat = normalise(text).replace(/[μµ]/g, "u");
  return scope.some((p) => p.includes(flat));
}
