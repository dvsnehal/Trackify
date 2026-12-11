// Panel ruling M5: critical values get a red card that must be acknowledged. The thresholds are
// MEDICAL FACTS, so this list stays EMPTY until a clinician reviews it (CLAUDE.md §5.9). Do not
// add a number here without a named reviewer and a review date; isCritical ignores an unreviewed
// list entirely. Units are the dictionary's canonical units. Bump `version` on every change.
export type CriticalThreshold = { slug: string; unit: string; below?: number; above?: number };
export type CriticalList = { version: string; reviewedBy: string | null; reviewedOn: string | null; thresholds: CriticalThreshold[] };

export const CRITICAL_LIST: CriticalList = { version: "0-unreviewed", reviewedBy: null, reviewedOn: null, thresholds: [] };

export function isCritical(slug: string | null | undefined, value: number | null, unit: string | null, list: CriticalList = CRITICAL_LIST): boolean {
  if (!list.reviewedBy || !list.reviewedOn || !slug || value === null || unit === null) return false;
  const t = list.thresholds.find((x) => x.slug === slug && x.unit === unit);
  return !!t && ((t.below !== undefined && value < t.below) || (t.above !== undefined && value > t.above));
}
