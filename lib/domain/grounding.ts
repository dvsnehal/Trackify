// Source-grounding check (§4.3): every extracted value string must appear in the raw PDF text.
// A necessary check, not a sufficient one: it catches invented or misread numbers, and a value
// that fails can never be confirmed without the user looking at it.

function normalise(s: string): string {
  return s.replace(/,/g, "").replace(/[≤]/g, "<=").replace(/[≥]/g, ">=").replace(/\s+/g, " ").trim().toLowerCase();
}

function escapeRegExp(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

// `page` is 1-based. When the model says which page a value is on, only that page counts.
export function isGrounded(valueRaw: string, pages: string[], page?: number | null): boolean {
  const value = normalise(valueRaw).replace(/^([<>]=?)\s+/, "$1");
  if (!value) return false;
  const scope = page && pages[page - 1] !== undefined ? [pages[page - 1]] : pages;
  // token boundaries: "5" must not match inside "15" or "5.2"
  const body = escapeRegExp(value).replace(/^(\\?[<>]=?)/, "$1\\s*");
  const pattern = new RegExp(`(?<![\\w.])${body}(?![\\w]|\\.\\d)`);
  return scope.some((p) => pattern.test(normalise(p)));
}
