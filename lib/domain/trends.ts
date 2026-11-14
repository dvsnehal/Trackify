import type { Comparator } from "@/lib/normalize/values";

export type Direction = "up" | "down" | "same";
export type Position = "within" | "above" | "below";

export function direction(previous: number, current: number): Direction {
  return current > previous ? "up" : current < previous ? "down" : "same";
}

// Position relative to the range printed on the SAME report (§5.3). No range -> null.
// A value with a comparator ("<0.5") is only placed when the answer is certain.
export function rangePosition(
  value: number | null,
  comparator: Comparator | null,
  low: number | null,
  high: number | null,
): Position | null {
  if (value === null || (low === null && high === null)) return null;
  if (comparator === "<" || comparator === "<=") {
    if (low !== null && (value < low || (value === low && comparator === "<"))) return "below";
    if (low === null && high !== null && value <= high) return "within";
    return null;
  }
  if (comparator === ">" || comparator === ">=") {
    if (high !== null && (value > high || (value === high && comparator === ">"))) return "above";
    if (high === null && low !== null && value >= low) return "within";
    return null;
  }
  if (low !== null && value < low) return "below";
  if (high !== null && value > high) return "above";
  // One-sided range ("< 200", "up to 200", "> 40") and the value sits exactly on the bound:
  // whether that counts as inside depends on wording we do not keep. Say nothing.
  if ((low === null || high === null) && (value === low || value === high)) return null;
  return "within";
}
