import { describe, expect, it } from "vitest";
import { lookupAlias, normalizeAlias } from "./alias";
import { parseRange, parseValue } from "./values";
import { normalizeUnit, toCanonical } from "./units";

describe("normalizeAlias", () => {
  it.each([
    ["Hemoglobin (Hb)", "hemoglobin hb"],
    ["  25-OH  Vitamin D ", "25 oh vitamin d"],
    ["SGPT/ALT", "sgpt alt"],
    ["S. Creatinine", "s creatinine"],
    ["T3, Total", "t3 total"],
  ])("%s -> %s", (a, b) => expect(normalizeAlias(a)).toBe(b));
});

describe("lookupAlias", () => {
  const aliases = new Map([["hemoglobin", "hb"], ["t3", "t3"], ["t4", "t4"], ["triglycerides", "tg"], ["alt", "alt"], ["alp", "alp"]]);
  it("exact", () => expect(lookupAlias("HEMOGLOBIN", aliases)).toEqual({ kind: "exact", testId: "hb" }));
  it("one typo in a long name only suggests", () =>
    expect(lookupAlias("Triglyceride", aliases)).toEqual({ kind: "suggestion", testId: "tg" }));
  it("never fuzzy-matches short names", () => {
    expect(lookupAlias("T5", aliases)).toEqual({ kind: "none" });
    expect(lookupAlias("ALQ", aliases)).toEqual({ kind: "none" });
  });
  it("unknown", () => expect(lookupAlias("Serum Copper", aliases)).toEqual({ kind: "none" }));
});

describe("parseValue", () => {
  it("plain", () => expect(parseValue("13.5")).toEqual({ numeric: 13.5, comparator: null, text: null }));
  it("Indian grouping", () => expect(parseValue("1,50,000").numeric).toBe(150000));
  it("comparator", () => expect(parseValue("<0.5")).toEqual({ numeric: 0.5, comparator: "<", text: null }));
  it("unicode comparator", () => expect(parseValue("≥ 90").comparator).toBe(">="));
  it("qualitative", () => expect(parseValue("Negative")).toEqual({ numeric: null, comparator: null, text: "Negative" }));
  it("number with trailing words is not a number", () => expect(parseValue("12 approx").numeric).toBeNull());
});

describe("parseRange", () => {
  it("a - b", () => expect(parseRange("13.0 - 17.0")).toEqual({ low: 13, high: 17 }));
  it("en dash", () => expect(parseRange("30–100")).toEqual({ low: 30, high: 100 }));
  it("< x", () => expect(parseRange("< 200")).toEqual({ low: null, high: 200 }));
  it("> x", () => expect(parseRange("> 40")).toEqual({ low: 40, high: null }));
  it("up to", () => expect(parseRange("Up to 1.2")).toEqual({ low: null, high: 1.2 }));
  it("multi-tier stays text only", () =>
    expect(parseRange("Desirable < 200 / Borderline 200-239 / High >= 240")).toEqual({ low: null, high: null }));
  it("empty", () => expect(parseRange(null)).toEqual({ low: null, high: null }));
});

describe("normalizeUnit", () => {
  it.each([
    ["mg/dL", "mg/dl"], ["µg/dL", "ug/dl"], ["mcg/dL", "ug/dl"], ["gm/dL", "g/dl"], ["g%", "g/dl"], ["mg%", "mg/dl"],
    ["/cumm", "/ul"], ["cells/cu.mm", "/ul"], ["10^3/µL", "10^3/ul"], ["x10³/µL", "10^3/ul"], ["thou/cumm", "10^3/ul"], ["K/uL", "10^3/ul"], ["k/cumm", "10^3/ul"], ["kg", "kg"],
    ["million/cumm", "10^6/ul"], ["mill/cumm", "10^6/ul"], ["lakhs/cumm", "10^5/ul"], ["IU/L", "u/l"], ["µIU/mL", "uiu/ml"],
    ["mm/1st hr", "mm/hr"], ["mL/min/1.73m²", "ml/min/1.73m2"], ["", ""],
  ])("%s -> %s", (a, b) => expect(normalizeUnit(a)).toBe(b));
});

describe("toCanonical", () => {
  const conv = [{ from_unit: "mmol/l", factor: 1 / 0.0555, offset: 0 }];
  it("same unit written differently", () => expect(toCanonical(95, "MG/DL", "mg/dL", conv)).toEqual({ value: 95, unit: "mg/dL" }));
  it("converts with the table", () => expect(toCanonical(5.5, "mmol/L", "mg/dL", conv)).toEqual({ value: 99.1, unit: "mg/dL" }));
  it("unknown unit -> null", () => expect(toCanonical(5.5, "furlongs", "mg/dL", conv)).toBeNull());
  it("missing unit -> null", () => expect(toCanonical(5.5, null, "mg/dL", conv)).toBeNull());
  it("unitless test", () => expect(toCanonical(3.2, null, null, [])).toEqual({ value: 3.2, unit: null }));
  it("applies offset", () =>
    expect(toCanonical(10, "x", "y", [{ from_unit: "x", factor: 2, offset: 1 }])).toEqual({ value: 21, unit: "y" }));
});
