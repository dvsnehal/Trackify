// BEST-EFFORT removal of direct identifiers before report text goes to the AI provider (§4.3 step 4).
// It is not a guarantee, and the consent screen says so. Rules only touch labelled header fields
// and unmistakable patterns (email, phone, Aadhaar-shaped numbers). They never touch a bare number,
// because that could be a result.

const MARK = "[removed]";

// Label, then ":" or "-", then the value up to the next column gap (2+ spaces) or end of line.
const LABELS = [
  "patient\\s*name", "pt\\.?\\s*name", "name\\s*of\\s*patient", "(?<!test\\s)(?<!lab\\s)(?<!doctor\\s)name",
  "patient\\s*id", "pt\\.?\\s*id", "uhid", "mrn", "mr\\s*no\\.?", "ip\\s*no\\.?", "op\\s*no\\.?",
  "lab\\s*(?:no|id|ref)\\.?", "sample\\s*(?:no|id)\\.?", "barcode(?:\\s*no\\.?)?", "accession\\s*(?:no|id)\\.?",
  "reg(?:istration|n)?\\.?\\s*(?:no|id)\\.?", "visit\\s*(?:no|id)\\.?", "bill\\s*(?:no|id)\\.?", "order\\s*(?:no|id)\\.?",
  "ref(?:erred|erring)?\\.?\\s*(?:by|dr\\.?|doctor)", "consultant", "address", "phone", "mobile", "contact(?:\\s*no\\.?)?", "tel\\.?",
  "e-?mail", "aadhaar(?:\\s*no\\.?)?", "passport(?:\\s*no\\.?)?", "abha(?:\\s*(?:no|id)\\.?)?",
];
const LABELLED = new RegExp(`\\b(${LABELS.join("|")})(\\s*[:\\-–]\\s*)(\\S(?:.*?\\S)?)(?=\\s{2,}|$)`, "gim");

const EMAIL = /[\w.+-]+@[\w-]+\.[\w.-]+/g;
const PHONE = /(?<![\d.])(?:\+?91[\s-]?)?[6-9]\d{4}[\s-]?\d{5}(?![\d.])/g;
const AADHAAR = /(?<![\d.])\d{4}\s\d{4}\s\d{4}(?![\d.])/g;

function escapeRegExp(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

export function redact(text: string, knownNames: string[] = []): string {
  let out = text.replace(LABELLED, (_m, label: string, sep: string) => `${label}${sep}${MARK}`);
  out = out.replace(EMAIL, MARK).replace(AADHAAR, MARK).replace(PHONE, MARK);
  // The profile's own name, wherever it appears (e.g. "Mrs. SUNITA RAO" with no label).
  for (const token of knownNames.flatMap((n) => n.split(/\s+/)).filter((t) => t.length >= 3)) {
    out = out.replace(new RegExp(`\\b${escapeRegExp(token)}\\b`, "gi"), MARK);
  }
  return out;
}

export type PatientHeader = { name: string | null; age: number | null; sex: "female" | "male" | null };

// Local, non-AI read of the patient line. Used only to warn "this report may be for someone else".
export function parsePatientHeader(text: string): PatientHeader {
  const name = text.match(/\b(?:patient\s*name|pt\.?\s*name|name\s*of\s*patient|(?<!test\s)(?<!lab\s)(?<!doctor\s)name)\s*[:\-–]\s*(\S(?:.*?\S)?)(?=\s{2,}|$)/im)?.[1] ?? null;
  const age = text.match(/\bage(?:\s*\/\s*(?:sex|gender))?\s*[:\-–]\s*(\d{1,3})/i)?.[1];
  const sex = text.match(/\b(?:sex|gender)\s*[:\-–]\s*(male|female|m|f)\b/i)?.[1] ?? text.match(/\b\d{1,3}\s*(?:y|yrs?|years?)\s*\/\s*(male|female|m|f)\b/i)?.[1];
  return {
    name: name ? name.replace(/^(mr|mrs|ms|miss|master|baby|dr|smt|shri|sri)\.?\s+/i, "") : null,
    age: age ? Number(age) : null,
    sex: sex ? (/^f/i.test(sex) ? "female" : "male") : null,
  };
}

// True only when the report clearly names someone else: no word of the printed name matches the profile.
export function looksLikeSomeoneElse(header: PatientHeader, profileName: string): boolean {
  if (!header.name) return false;
  const words = (s: string) => new Set(s.toLowerCase().split(/[^a-z]+/).filter((w) => w.length >= 3));
  const printed = words(header.name);
  const profile = words(profileName);
  if (!printed.size || !profile.size) return false;
  return ![...printed].some((w) => profile.has(w));
}
