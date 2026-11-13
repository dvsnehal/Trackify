import type { Change, SummaryFacts } from "./facts";
import { formatDate, formatNumber } from "@/lib/format";

export const MAX_SUMMARY_CHARS = 700;
export const MAX_SUMMARY_SENTENCES = 6;

// §5.4. Substring match on purpose: over-blocking only costs a fallback to the template.
export const BANNED_PHRASES = [
  "diagnos", "disease", "disorder", "condition", "you should", "should", "recommend", "advis", "suggest",
  "treat", "cure", "risk", "danger", "deficien", "insufficien", "abnormal", "normal", "healthy", "unhealthy",
  "take", "stop", "increase your", "decrease your", "reduce your", "improv", "worse", "worsen", "better",
  "good", "bad", "concern", "worry", "alarming", "severe", "critical", "urgent", "medicat", "medicine",
  "dose", "diet", "exercise", "supplement", "consult", "must",
];

function rangeText(low: number | null, high: number | null): string {
  if (low !== null && high !== null) return `${formatNumber(low)}–${formatNumber(high)}`;
  if (high !== null) return `up to ${formatNumber(high)}`;
  if (low !== null) return `${formatNumber(low)} or more`;
  return "";
}

function positionSentence(c: Pick<Change, "position" | "ref_low" | "ref_high">): string {
  if (!c.position) return "";
  const where = c.position === "within" ? "within" : c.position;
  return ` It is ${where} the range printed on your report (${rangeText(c.ref_low, c.ref_high)}).`;
}

function changeSentence(c: Change): string {
  const unit = c.unit ? ` ${c.unit}` : "";
  const verb = c.direction === "up" ? "went up from" : c.direction === "down" ? "went down from" : "stayed at";
  const values =
    c.direction === "same"
      ? `${formatNumber(c.current)}${unit}`
      : `${formatNumber(c.previous)} to ${formatNumber(c.current)}${unit}`;
  return `${c.name} ${verb} ${values} since ${formatDate(c.previous_date)}.${positionSentence(c)}`;
}

function list(names: string[]): string {
  const shown = names.slice(0, 4);
  const more = names.length - shown.length;
  return shown.join(", ") + (more > 0 ? ` and ${more} more` : "");
}

// Plain template: the fallback, and also the baseline every AI phrasing is checked against.
// Tests outside the report's range come first, then other changes. No judgement words.
export function templateSummary(facts: SummaryFacts): string {
  const outside = facts.changes.filter((c) => c.position === "above" || c.position === "below");
  const rest = facts.changes.filter((c) => !outside.includes(c));
  const detailed = [...outside, ...rest].slice(0, 3);
  const parts = detailed.map(changeSentence);
  const others = facts.changes.length - detailed.length;
  if (others > 0) parts.push(`${others} other ${others === 1 ? "test was" : "tests were"} also compared with earlier reports.`);
  if (facts.first_time.length) parts.push(`First time on record: ${list(facts.first_time.map((f) => f.name))}.`);
  if (facts.not_in_this_report.length) parts.push(`On your last report but not on this one: ${list(facts.not_in_this_report)}.`);
  if (!parts.length) parts.push("This report has been saved. There are no earlier results to compare it with yet.");
  return parts.join(" ");
}

function numbersIn(text: string): string[] {
  return (text.match(/\d+(?:,\d+)*(?:\.\d+)?/g) ?? []).map((n) => String(Number(n.replace(/,/g, ""))));
}

export type PostCheck = { ok: true } | { ok: false; reason: "number" | "banned" | "length" };

// Rejects AI phrasing that (a) contains any number that is not in the template built from the
// same facts, (b) uses a banned phrase, or (c) is too long. The template is the source of truth
// for allowed numbers, so dates and counts are covered without special cases.
export function postCheckSummary(text: string, facts: SummaryFacts): PostCheck {
  const sentences = text.split(/(?<=[.!?])\s+/).filter(Boolean).length;
  if (!text.trim() || text.length > MAX_SUMMARY_CHARS || sentences > MAX_SUMMARY_SENTENCES) {
    return { ok: false, reason: "length" };
  }
  const lower = text.toLowerCase();
  if (BANNED_PHRASES.some((p) => lower.includes(p))) return { ok: false, reason: "banned" };
  const allowed = new Set(numbersIn(allFactsText(facts)));
  if (numbersIn(text).some((n) => !allowed.has(n))) return { ok: false, reason: "number" };
  return { ok: true };
}

// Every number the AI is allowed to repeat: all changes and first-time values, not just the
// three the template details.
function allFactsText(facts: SummaryFacts): string {
  return [
    templateSummary(facts),
    ...facts.changes.map(changeSentence),
    ...facts.first_time.map((f) => `${f.value ?? ""} ${rangeText(f.ref_low, f.ref_high)}`),
    String(facts.changes.length), String(facts.first_time.length), String(facts.not_in_this_report.length),
    formatDate(facts.report_date),
  ].join(" ");
}
