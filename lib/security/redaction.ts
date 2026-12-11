// BEST-EFFORT removal of direct identifiers before report text goes to the AI provider (§4.3 step 4).
// It is not a guarantee, and the consent screen says so. Rules only touch labelled header fields
// and unmistakable patterns (email, phone, titled names). They never touch a bare number, because
// that could be a result. Known gaps: names with no title and no label, free-text addresses.

const MARK = "[removed]";

// Label, then ":" or "-", then the value up to the next column gap (2+ spaces) or end of line.
const LABELS = [
  "patient", "d\\.?o\\.?b\\.?", "date\\s*of\\s*birth", "[sdwc]\\s*/\\s*o", "collected\\s*at", "collection\\s*cent(?:re|er)", "pan(?:\\s*no\\.?)?",
  "patient\\s*name", "pt\\.?\\s*name", "name\\s*of\\s*patient", "(?<!test\\s)(?<!lab\\s)(?<!doctor\\s)name",
  "patient\\s*id", "pt\\.?\\s*id", "uhid", "mrn", "mr\\s*no\\.?", "ip\\s*no\\.?", "op\\s*no\\.?",
  "lab\\s*(?:no|id|ref)\\.?", "sample\\s*(?:no|id)\\.?", "barcode(?:\\s*no\\.?)?", "accession\\s*(?:no|id)\\.?",
  "reg(?:istration|n)?\\.?\\s*(?:no|id)\\.?", "visit\\s*(?:no|id)\\.?", "bill\\s*(?:no|id)\\.?", "order\\s*(?:no|id)\\.?",
  "ref(?:erred|erring)?\\.?\\s*(?:by|dr\\.?|doctor)", "consultant", "address", "phone", "mobile", "contact(?:\\s*no\\.?)?", "tel\\.?",
  "e-?mail", "aadhaar(?:\\s*no\\.?)?", "passport(?:\\s*no\\.?)?", "abha(?:\\s*(?:no|id)\\.?)?",
];
const LABELLED = new RegExp(`\\b(${LABELS.join("|")})(\\s*[:\\-–]\\s*)(\\S(?:.*?\\S)?)(?=\\s{2,}|$)`, "gim");

// Strong labels are also redacted when the report uses a table layout with no ":" ("Name   SUNITA RAO").
const STRONG_NO_COLON = /\b(patient\s*name|name\s*of\s*patient|patient|uhid|mrn|address|ref(?:erred)?\.?\s*by)(\s{2,}|\.)(\S(?:.*?\S)?)(?=\s{2,}|$)/gim;
// A bare "Name" column: only when what follows is plainly a person's name (letters only).
const BARE_NAME = /(?<!test\s)(?<!lab\s)(?<!doctor\s)(?<!investigation\s)\b(name)(\s{2,})([A-Za-z.]+(?:\s[A-Za-z.]+){0,4})(?=\s{2,}|$)/gim;
// "Mrs. SUNITA RAO (61Y/F)": a title followed by a capitalised name.
const TITLED_NAME = /\b(?:Mr|Mrs|Ms|Miss|Smt|Shri|Sri|Master|Baby|Kum)\.?\s+[A-Z][A-Za-z.]*(?:\s+[A-Z][A-Za-z.]*){0,3}/g;
const EMAIL = /[\w.+-]+@[\w-]+\.[\w.-]+/g;
const PHONE = /(?<![\d.])(?:\+?91[\s-]?)?[6-9]\d(?:[\s-]?\d){8}(?![\d.])/g;
const LANDLINE = /(?<![\d.])0\d{2,4}[\s-]\d{6,8}(?![\d.])/g;
// 12 digits in groups of four, only on a line with no result-like text before it (three 4-digit
// numbers in a row can also be "value low high" in a results table).
const AADHAAR = /^(?:[^\d\n]*?\b(?:aadhaar|aadhar|uid)\b[^\d\n]*|\s*)\d{4}\s\d{4}\s\d{4}(?![\d.])/gim;

function escapeRegExp(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

export function redact(text: string, knownNames: string[] = []): string {
  let out = text.replace(LABELLED, (_m, label: string, sep: string) => `${label}${sep}${MARK}`);
  out = out.replace(STRONG_NO_COLON, (_m, label: string, sep: string) => `${label}${sep}${MARK}`);
  out = out.replace(BARE_NAME, (_m, label: string, sep: string) => `${label}${sep}${MARK}`);
  // an address usually runs on to the next line: drop the line after a redacted address too
  out = out.replace(/(\baddress\s*[:\-–]\s*\[removed\][^\n]*\n)([^\n:]*)(?=\n|$)/gi, (_m, first: string, next: string) => (/\d[\d.]*\s*(?:-|to)\s*\d|\s{2,}\d/.test(next) ? first + next : `${first}${MARK}`));
  out = out.replace(TITLED_NAME, MARK).replace(EMAIL, MARK).replace(AADHAAR, MARK).replace(PHONE, MARK).replace(LANDLINE, MARK);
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
// Names people give family members instead of their real name: nothing to compare against.
const RELATION_WORDS = new Set(["mom", "mum", "mummy", "mommy", "mother", "amma", "ammi", "maa", "aai", "dad", "daddy", "father", "papa", "appa", "abba", "baba", "nana", "nani", "dada", "dadi", "ajji", "ajja", "thatha", "paati", "grandma", "grandmother", "grandpa", "grandfather", "granny", "wife", "husband", "son", "daughter", "brother", "sister", "bhai", "didi", "akka", "anna", "uncle", "aunty", "auntie", "self", "myself"]);

export function looksLikeSomeoneElse(header: PatientHeader, profileName: string): boolean {
  if (!header.name) return false;
  const words = (s: string) => new Set(s.toLowerCase().split(/[^a-z]+/).filter((w) => w.length >= 3));
  const printed = words(header.name);
  const profile = new Set([...words(profileName)].filter((w) => !RELATION_WORDS.has(w)));
  if (!printed.size || !profile.size) return false;
  return ![...printed].some((w) => profile.has(w));
}

// P0 (panel review): the AI sometimes copies header text (IDs, file names, redaction marks) into
// lab_name, which is shown everywhere and exported. Keep a lab name only when it looks like a
// name; otherwise null, and the person types it on the Confirm screen. Same rule in the repair
// migration 20261211000100_lab_name_repair.sql.
export function cleanLabName(raw: string | null | undefined): string | null {
  const name = (raw ?? "").replace(/\s+/g, " ").trim();
  if (name.length < 3 || name.length > 80) return null;
  if (name.includes(MARK) || /\d{5,}/.test(name) || /[@\[\]{}<>|\\/_]/.test(name) || /\.(pdf|jpe?g|png|heic)\b/i.test(name)) return null;
  if ((name.match(/[A-Za-z]/g) ?? []).length < 3) return null;
  return redact(name) === name ? name : null; // a phone, email or titled person's name inside it
}
