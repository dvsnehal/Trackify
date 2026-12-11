import type { Change, SummaryFacts } from "./facts";
import { formatDate, formatNumber } from "@/lib/format";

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

export { postCheckSummary, MAX_SUMMARY_CHARS, MAX_SUMMARY_SENTENCES, type PostCheck } from "./summary-check";

// Summary text -> up to 3 bullets. Splits on a stop followed by space and a capital, so "26.3" stays
// whole; "It is below the range…" belongs to the change sentence before it.
export function summaryBullets(text: string): string[] {
  return text.split(/(?<=[.!?])\s+(?=[A-Z])/).reduce<string[]>((acc, x) => {
    if (acc.length && x.startsWith("It is ")) acc[acc.length - 1] += ` ${x}`; else acc.push(x);
    return acc;
  }, []).slice(0, 3);
}
