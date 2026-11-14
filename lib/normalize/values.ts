export type Comparator = "<" | ">" | "<=" | ">=";

export type ParsedValue = {
  numeric: number | null;
  comparator: Comparator | null;
  text: string | null; // qualitative results such as "Negative"
};

const NUM = String.raw`\d[\d,]*(?:\.\d+)?|\.\d+`;

// "1,50,000" (Indian grouping) and "150,000" both mean 150000. A comma is never a decimal mark
// on Indian lab reports.
function toNumber(s: string): number {
  return Number(s.replace(/,/g, ""));
}

function comparatorOf(s: string): Comparator | null {
  const c = s.replace("≤", "<=").replace("≥", ">=").replace(/\s/g, "");
  return c === "<" || c === ">" || c === "<=" || c === ">=" ? c : null;
}

// Western (1,234,567) or Indian (12,34,567) grouping. "5,6" is a decimal comma or a typo: not a number.
const GROUPED = /^\d{1,3}(,\d{3})+(\.\d+)?$|^\d{1,2}(,\d{2})*,\d{3}(\.\d+)?$/;

export function parseValue(raw: string): ParsedValue {
  const s = raw.trim();
  const m = s.match(new RegExp(`^([<>]=?|≤|≥)?\\s*(${NUM})$`));
  if (m && m[2].includes(",") && !GROUPED.test(m[2])) return { numeric: null, comparator: null, text: s };
  if (m) return { numeric: toNumber(m[2]), comparator: m[1] ? comparatorOf(m[1]) : null, text: null };
  return { numeric: null, comparator: null, text: s || null };
}

export type ParsedRange = { low: number | null; high: number | null };

// Sets low/high only when the range is unambiguous (§8.2). Multi-tier ranges such as
// "Desirable < 200 / Borderline 200-239 / High >= 240" return nulls and stay in ref_text.
export function parseRange(raw: string | null | undefined): ParsedRange {
  const none = { low: null, high: null };
  if (!raw) return none;
  const s = raw.trim().replace(/[–—]/g, "-");
  let m = s.match(new RegExp(`^(${NUM})\\s*(?:-|to)\\s*(${NUM})$`, "i"));
  if (m) {
    const low = toNumber(m[1]);
    const high = toNumber(m[2]);
    return low <= high ? { low, high } : none;
  }
  m = s.match(new RegExp(`^(?:<=?|≤|up\\s*to|less than)\\s*(${NUM})$`, "i"));
  if (m) return { low: null, high: toNumber(m[1]) };
  m = s.match(new RegExp(`^(?:>=?|≥|more than|above)\\s*(${NUM})$`, "i"));
  if (m) return { low: toNumber(m[1]), high: null };
  return none;
}
