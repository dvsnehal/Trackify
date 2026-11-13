import { describe, expect, it } from "vitest";
import { direction, rangePosition } from "./trends";
import { computeFacts, type ConfirmedResult } from "./facts";
import { BANNED_PHRASES, postCheckSummary, templateSummary } from "./summary";
import { selectQuestions, DOCTOR_QUESTIONS } from "./questions";
import { canAddProfile, canUpload } from "@/lib/entitlements";
import { ageInYears, formatDate } from "@/lib/format";

const r = (o: Partial<ConfirmedResult>): ConfirmedResult => ({
  report_id: "r2", test_id: "vitd", name: "Vitamin D", value: 26, comparator: null, unit: "ng/mL",
  ref_low: 30, ref_high: 100, date: "2026-06-10", ...o,
});

describe("trends", () => {
  it("direction", () => {
    expect(direction(18, 26)).toBe("up");
    expect(direction(26, 18)).toBe("down");
    expect(direction(5, 5)).toBe("same");
  });
  it("range position", () => {
    expect(rangePosition(26, null, 30, 100)).toBe("below");
    expect(rangePosition(30, null, 30, 100)).toBe("within");
    expect(rangePosition(101, null, 30, 100)).toBe("above");
    expect(rangePosition(150, null, null, 200)).toBe("within");
    expect(rangePosition(26, null, null, null)).toBeNull();
  });
  it("comparator values are placed only when certain", () => {
    expect(rangePosition(0.5, "<", 1, 5)).toBe("below");
    expect(rangePosition(3, "<", 1, 5)).toBeNull();
    expect(rangePosition(0.5, "<", null, 5)).toBe("within");
    expect(rangePosition(90, ">", 10, 60)).toBe("above");
  });
});

describe("computeFacts", () => {
  const history = [
    r({ report_id: "r0", value: 12, date: "2025-06-01" }),
    r({ report_id: "r1", value: 18, date: "2026-01-05" }),
    r({ report_id: "r1", test_id: "b12", name: "B12", value: 300, unit: "pg/mL", date: "2026-01-05" }),
  ];
  const facts = computeFacts([r({}), r({ test_id: "tsh", name: "TSH", value: 2.5, unit: "µIU/mL", ref_low: 0.4, ref_high: 4 })], history);
  it("compares with the most recent earlier result", () => {
    expect(facts.changes).toHaveLength(1);
    expect(facts.changes[0]).toMatchObject({ previous: 18, current: 26, direction: "up", position: "below", previous_date: "2026-01-05" });
  });
  it("lists first-time and missing tests", () => {
    expect(facts.first_time.map((f) => f.name)).toEqual(["TSH"]);
    expect(facts.not_in_this_report).toEqual(["B12"]);
  });
  it("does not compare across units", () => {
    const f = computeFacts([r({ unit: "nmol/L" })], history);
    expect(f.changes).toHaveLength(0);
  });
});

describe("summary", () => {
  const facts = computeFacts([r({})], [r({ report_id: "r1", value: 18, date: "2026-01-05" })]);
  const template = templateSummary(facts);
  it("template is neutral and factual", () => {
    expect(template).toBe(
      "Vitamin D went up from 18 to 26 ng/mL since 05 Jan 2026. It is below the range printed on your report (30–100).",
    );
  });
  it("template passes its own post-check", () => expect(postCheckSummary(template, facts)).toEqual({ ok: true }));
  it("template with nothing to compare", () =>
    expect(templateSummary(computeFacts([], []))).toMatch(/no earlier results/));
  it("rejects an injected number", () =>
    expect(postCheckSummary("Vitamin D went up from 18 to 27 ng/mL.", facts)).toEqual({ ok: false, reason: "number" }));
  it.each(["You should take vitamin D.", "This suggests a deficiency.", "Your level is improving.", "This is dangerous.", "Your result is normal."])(
    "rejects banned phrasing: %s",
    (t) => expect(postCheckSummary(t, facts)).toEqual({ ok: false, reason: "banned" }),
  );
  it("rejects long text", () => {
    expect(postCheckSummary("Vitamin D went up. ".repeat(7), facts)).toEqual({ ok: false, reason: "length" });
    expect(postCheckSummary("a".repeat(701), facts)).toEqual({ ok: false, reason: "length" });
  });
  it("rejects empty text", () => expect(postCheckSummary(" ", facts).ok).toBe(false));
  it("the spec's banned list is covered", () => {
    for (const p of ["diagnos", "disease", "you should", "recommend", "treat", "cure", "risk", "danger", "deficien", "take", "stop", "increase your", "decrease your"]) {
      expect(BANNED_PHRASES.some((b) => p.includes(b) || b.includes(p))).toBe(true);
    }
  });
});

describe("doctor questions", () => {
  it("always from the fixed list, at most 5", () => {
    const fixed = new Set<string>(Object.values(DOCTOR_QUESTIONS));
    const q = selectQuestions({ anyOutsideRange: true, anyChanged: true, anyEvents: true });
    expect(q).toHaveLength(5);
    expect(q.every((x) => fixed.has(x))).toBe(true);
    expect(selectQuestions({ anyOutsideRange: false, anyChanged: false, anyEvents: false })).toHaveLength(3);
  });
});

describe("entitlements and format", () => {
  const free = { id: "free", max_profiles: null, max_reports_per_month: null };
  it("free plan is unlimited", () => {
    expect(canAddProfile(free, 99)).toBe(true);
    expect(canUpload(free, 999)).toBe(true);
    expect(canAddProfile({ ...free, max_profiles: 2 }, 2)).toBe(false);
  });
  it("dates are DD MMM YYYY and never shift a day", () => {
    expect(formatDate("2026-01-05")).toBe("05 Jan 2026");
    expect(formatDate("2026-09-14")).toBe("14 Sep 2026");
    expect(formatDate("2026-09-14T20:00:00Z")).toBe("15 Sep 2026"); // 01:30 IST next day
  });
  it("age", () => {
    expect(ageInYears("2010-11-15", "2026-11-14")).toBe(15);
    expect(ageInYears("2008-11-14", "2026-11-14")).toBe(18);
  });
});
