import { describe, expect, it } from "vitest";
import { CRITICAL_LIST, isCritical, type CriticalList } from "./critical";

// Made-up numbers for the mechanism only. They are not clinical thresholds.
const reviewed: CriticalList = { version: "test", reviewedBy: "Test Reviewer", reviewedOn: "2026-12-11", thresholds: [{ slug: "x", unit: "u", below: 10, above: 90 }] };

describe("critical values (mechanism only)", () => {
  it("ships empty and unreviewed, so nothing is ever flagged", () => {
    expect(CRITICAL_LIST.thresholds).toEqual([]);
    expect(CRITICAL_LIST.reviewedBy).toBeNull();
    expect(isCritical("x", 1, "u")).toBe(false);
  });
  it("an unreviewed list is ignored even if it has entries", () => {
    expect(isCritical("x", 1, "u", { ...reviewed, reviewedBy: null })).toBe(false);
  });
  it("flags beyond a reviewed limit, same test and unit only", () => {
    expect(isCritical("x", 9, "u", reviewed)).toBe(true);
    expect(isCritical("x", 91, "u", reviewed)).toBe(true);
    expect(isCritical("x", 10, "u", reviewed)).toBe(false);
    expect(isCritical("x", 9, "other", reviewed)).toBe(false);
    expect(isCritical("y", 9, "u", reviewed)).toBe(false);
    expect(isCritical("x", null, "u", reviewed)).toBe(false);
  });
});
