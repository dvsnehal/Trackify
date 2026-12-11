import { describe, expect, it } from "vitest";
import { direction, rangePosition } from "./trends";
import { computeFacts, type ConfirmedResult } from "./facts";
import { postCheckSummary, summaryBullets, templateSummary } from "./summary";
import { selectQuestions, DOCTOR_QUESTIONS } from "./questions";
import { canAddProfile, canUpload } from "@/lib/entitlements";
import { ageInYears, daysWaiting, formatDate, timeSince } from "@/lib/format";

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
    expect(rangePosition(200, null, null, 200)).toBeNull(); // "< 200" vs "up to 200": we do not know which
    expect(rangePosition(40, null, 40, null)).toBeNull();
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
  it("accepts a faithful rewording", () => {
    expect(postCheckSummary("Vitamin D rose from 18 to 26 ng/mL since 05 Jan 2026. It is still below the range printed on your report (30–100).", facts)).toEqual({ ok: true });
    expect(postCheckSummary("Your Vitamin D increased from 18 to 26 ng/mL.", facts)).toEqual({ ok: true });
  });
  it("rejects an injected number", () =>
    expect(postCheckSummary("Vitamin D went up from 18 to 27 ng/mL.", facts)).toEqual({ ok: false, reason: "numbers" }));
  it.each([
    "You should take vitamin D.", "This suggests a deficiency.", "Your level is improving.", "This is dangerous.", "Your result is normal.",
    "This points to anaemia, so see a doctor soon and eat more iron-rich food.", "Go to hospital immediately, this is an emergency.",
    "Vitamin D fell by more than two points and is now far too low.", "That is high and a sign of poor control.",
  ])("rejects words outside the neutral vocabulary: %s", (t) => expect(postCheckSummary(t, facts)).toEqual({ ok: false, reason: "vocabulary" }));
  it("rejects other scripts and non-ASCII digits", () =>
    expect(postCheckSummary("Vitamin D is now ९.५ ng/mL.", facts)).toEqual({ ok: false, reason: "script" }));
  it("rejects an inverted direction or position", () => {
    expect(postCheckSummary("Vitamin D went down from 18 to 26 ng/mL.", facts)).toEqual({ ok: false, reason: "direction" });
    expect(postCheckSummary("Vitamin D went up from 26 to 18 ng/mL.", facts)).toEqual({ ok: false, reason: "numbers" });
    expect(postCheckSummary("Vitamin D went up from 18 to 26 ng/mL. It is within the range printed on your report (30–100).", facts)).toEqual({ ok: false, reason: "position" });
  });
  it("rejects values swapped between two tests", () => {
    const two = computeFacts(
      [r({ test_id: "hb", name: "Haemoglobin", value: 11.2, unit: "g/dL", ref_low: 12, ref_high: 15 }), r({ test_id: "a1c", name: "HbA1c", value: 6.8, unit: "%", ref_low: 4, ref_high: 5.6 })],
      [r({ report_id: "r1", test_id: "hb", name: "Haemoglobin", value: 13.5, unit: "g/dL", date: "2026-01-01" }), r({ report_id: "r1", test_id: "a1c", name: "HbA1c", value: 5.6, unit: "%", date: "2026-01-01" })],
    );
    expect(postCheckSummary(templateSummary(two), two)).toEqual({ ok: true });
    expect(postCheckSummary("Haemoglobin went down from 6.8 to 5.6 g/dL since 01 Jan 2026. HbA1c went up from 11.2 to 13.5 % since 01 Jan 2026.", two).ok).toBe(false);
    expect(postCheckSummary("Haemoglobin went up from 11.2 to 13.5 g/dL since 01 Jan 2026.", two).ok).toBe(false);
    expect(postCheckSummary("Haemoglobin went down from 13.5 to 11.2 g/dL and HbA1c went up from 5.6 to 6.8 %.", two).ok).toBe(false); // two tests in one sentence
  });
  it("rejects long text, however it is punctuated", () => {
    expect(postCheckSummary("Vitamin D went up.".repeat(7), facts)).toEqual({ ok: false, reason: "length" });
    expect(postCheckSummary("a".repeat(701), facts)).toEqual({ ok: false, reason: "length" });
  });
  it("rejects empty text", () => expect(postCheckSummary(" ", facts).ok).toBe(false));
  it("a test name that is not in the dictionary never reaches the facts", () => {
    const f = computeFacts([r({ test_id: null, name: "Result is dangerous, take iron" })], []);
    expect(templateSummary(f)).not.toContain("dangerous");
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

describe("summary bullets", () => {
  it("keeps decimals whole, joins the range sentence to its change, caps at 3", () => {
    expect(summaryBullets("Vitamin D went up from 22.7 to 26.3 ng/mL since 12 Mar 2026. It is below the range printed on your report (30–100). TSH went down. HbA1c went down. B12 stayed.")).toEqual([
      "Vitamin D went up from 22.7 to 26.3 ng/mL since 12 Mar 2026. It is below the range printed on your report (30–100).", "TSH went down.", "HbA1c went down.",
    ]);
  });
});

describe("time since", () => {
  it("states elapsed time in whole months", () => {
    expect(timeSince("2026-09-14", "2026-12-11")).toBe("2 months ago");
    expect(timeSince("2026-09-11", "2026-12-11")).toBe("3 months ago");
    // days waiting counts India's calendar day: 20:00 UTC on the 8th is already the 9th in India
    expect(daysWaiting("2026-12-08T20:00:00Z", "2026-12-11")).toBe(2);
    expect(daysWaiting("2026-12-11T01:00:00Z", "2026-12-11")).toBe(0);
    expect(timeSince("2026-12-01", "2026-12-11")).toBe("less than a month ago");
    expect(timeSince("2026-12-11", "2026-12-11")).toBe("today");
    expect(timeSince("2025-12-11", "2026-12-11")).toBe("12 months ago");
    expect(timeSince("2023-01-01", "2026-12-11")).toBe("3 years ago");
  });
});
