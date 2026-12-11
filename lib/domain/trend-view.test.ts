import { describe, expect, it } from "vitest";
import { aroundThisTime, bigChange, parseThresholds, pctChange, previousResult, sortSeries, unitMismatches, yDomain } from "./trends";

const s = (name: string, prev: number | null, latest: number, position: "within" | "above" | "below" | null = "within", category = "Other") =>
  ({ name, category, latest: { position, value: latest }, previous: prev === null ? null : { value: prev } });

describe("sorting trend cards", () => {
  const list = [s("TSH", 4.6, 3.8, "within", "Thyroid"), s("Vitamin D", 11.2, 26.3, "below", "Vitamins"), s("HDL", null, 52, null, "Lipids"), s("B12", 455, 412, "within", "Vitamins")];
  it("% change", () => {
    expect(pctChange(s("x", 10, 15))).toBe(50);
    expect(pctChange(s("x", 10, 5))).toBe(-50);
    expect(pctChange(s("x", null, 5))).toBeNull();
    expect(pctChange(s("x", 0, 5))).toBe(Infinity);
  });
  it("changed most: largest |%| first, single results last", () => {
    expect(sortSeries(list, "changed").map((x) => x.name)).toEqual(["Vitamin D", "TSH", "B12", "HDL"]);
  });
  it("a fall counts as much as a rise", () => {
    expect(sortSeries([s("A", 100, 110), s("B", 100, 70)], "changed").map((x) => x.name)).toEqual(["B", "A"]);
  });
  it("outside the report's range first, then within, then no range", () => {
    expect(sortSeries(list, "outside").map((x) => x.name)).toEqual(["Vitamin D", "B12", "TSH", "HDL"]);
  });
  it("A–Z and by group", () => {
    expect(sortSeries(list, "az").map((x) => x.name)).toEqual(["B12", "HDL", "TSH", "Vitamin D"]);
    expect(sortSeries([...list, s("Z", 1, 1, null, "Other")], "group").map((x) => x.category)).toEqual(["Lipids", "Thyroid", "Vitamins", "Vitamins", "Other"]);
  });
});

describe("y-axis domain", () => {
  it("fits the data, includes a near range edge, skips a far one, does not force zero", () => {
    const [lo, hi] = yDomain([11.2, 14, 18.4, 22.7, 26.3], [30, 100]);
    expect(lo).toBeGreaterThan(8);
    expect(lo).toBeLessThan(11.2);
    expect(hi).toBeGreaterThan(30);
    expect(hi).toBeLessThan(33);
  });
  it("pads a flat series and never goes below zero for positive data", () => {
    expect(yDomain([5, 5], [])).toEqual([4.95, 5.05]);
    expect(yDomain([0.1, 5], [])[0]).toBe(0);
    expect(yDomain([-3, 2], [])[0]).toBeLessThan(-3);
  });
});

describe("unit mismatch", () => {
  it("lists numeric results in another unit", () => {
    expect(unitMismatches([{ value: 1, unit: "ng/mL" }, { value: 50, unit: "nmol/L" }, { value: null, unit: "x" }], "ng/mL")).toEqual(["nmol/L"]);
    expect(unitMismatches([{ value: 1, unit: "ng/mL" }], "ng/mL")).toEqual([]);
  });
});

describe("threshold ranges", () => {
  it("parses labelled thresholds", () => {
    expect(parseThresholds("Non-diabetic < 5.7 / Pre-diabetic 5.7 - 6.4 / Diabetic >= 6.5")).toEqual([
      { value: 5.7, label: "Non-diabetic < 5.7", side: "below" },
      { value: 5.7, label: "Pre-diabetic 5.7 - 6.4", side: "above" },
      { value: 6.5, label: "Diabetic >= 6.5", side: "above" },
    ]);
    expect(parseThresholds("Desirable < 200 / Borderline 200 - 239 / High >= 240")?.map((t) => t.value)).toEqual([200, 200, 240]);
  });
  it("returns null for anything else", () => {
    expect(parseThresholds("< 100")).toBeNull();
    expect(parseThresholds("70 - 100")).toBeNull();
    expect(parseThresholds(null)).toBeNull();
    expect(parseThresholds("Normal: see note / Borderline 200 - 239")).toBeNull();
  });
});

describe("previous value on the confirm page", () => {
  const pts = [{ date: "2025-03-04", v: 1 }, { date: "2026-03-12", v: 2 }, { date: "2026-09-14", v: 3 }];
  it("takes the latest on or before the report date", () => {
    expect(previousResult(pts, "2026-10-05")?.v).toBe(3);
    expect(previousResult(pts, "2026-05-01")?.v).toBe(2);
    expect(previousResult(pts, "2025-01-01")).toBeNull();
    expect(previousResult(pts, null)?.v).toBe(3);
  });
  it("flags more than 3x or less than a third", () => {
    expect(bigChange(263, 26.3)).toBe(true);
    expect(bigChange(8, 26.3)).toBe(true);
    expect(bigChange(30, 26.3)).toBe(false);
    expect(bigChange(5, 0)).toBe(false);
  });
});

describe("what else changed around this time", () => {
  const t = (key: string, prev: [string, number] | null, latest: [string, number]) =>
    ({ key, name: key, unit: "u", latest: { date: latest[0], value: latest[1] }, previous: prev && { date: prev[0], value: prev[1] } });
  const vitd = t("vitd", ["2026-03-12", 22.7], ["2026-09-14", 26.3]);
  const all = [vitd, t("tsh", ["2026-03-12", 4.6], ["2026-09-14", 3.8]), t("b12", ["2026-03-12", 412], ["2026-09-14", 412]), t("hdl", null, ["2026-09-14", 52]), t("old", ["2025-01-01", 1], ["2026-03-12", 2])];
  const notes = [{ event_date: "2026-03-12", label: "on the start day" }, { event_date: "2026-05-01", label: "Dose changed" }, { event_date: "2026-10-01", label: "after" }];
  it("lists notes in the period and other tests that changed on the same report", () => {
    const r = aroundThisTime(vitd, all, notes)!;
    expect(r.notes.map((n) => n.label)).toEqual(["Dose changed"]);
    expect(r.others.map((s) => s.key)).toEqual(["tsh"]);
  });
  it("needs a previous result", () => {
    expect(aroundThisTime(all[3], all, notes)).toBeNull();
  });
});
