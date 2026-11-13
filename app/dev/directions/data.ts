// SYNTHETIC data for the design-direction pages only. Fictional person, fictional lab.
import { direction, rangePosition, type Direction, type Position } from "@/lib/domain/trends";
import { formatDate, formatNumber } from "@/lib/format";

export const DISCLAIMER =
  "This app organises your lab reports. It is not medical advice. Always discuss your results with a qualified doctor.";

export const profiles = [
  { id: "sunita", name: "Sunita Rao", relation: "Mother", initial: "S" },
  { id: "vikram", name: "Vikram Rao", relation: "Me", initial: "V" },
  { id: "mohan", name: "Mohan Rao", relation: "Father", initial: "M" },
];

export const reportDates = ["2025-11-18", "2026-03-12", "2026-09-14"];

export type Test = {
  id: string;
  name: string;
  full?: string; // abbreviation spelled out next to the short name
  category: string;
  unit: string;
  refLow: number | null;
  refHigh: number | null;
  refText?: string;
  values: (number | null)[]; // aligned with reportDates
};

export const tests: Test[] = [
  { id: "tsh", name: "TSH", full: "Thyroid Stimulating Hormone", category: "Thyroid", unit: "µIU/mL", refLow: 0.35, refHigh: 4.94, values: [5.1, 4.6, 3.8] },
  { id: "ft4", name: "Free T4", category: "Thyroid", unit: "ng/dL", refLow: 0.7, refHigh: 1.48, values: [0.98, 1.04, 1.1] },
  { id: "vitd", name: "Vitamin D", full: "25-Hydroxy", category: "Vitamins", unit: "ng/mL", refLow: 30, refHigh: 100, values: [14, 18, 26] },
  { id: "b12", name: "Vitamin B12", category: "Vitamins", unit: "pg/mL", refLow: 187, refHigh: 883, values: [null, 455, 412] },
  { id: "hba1c", name: "HbA1c", full: "Glycated Haemoglobin", category: "Diabetes", unit: "%", refLow: null, refHigh: null, refText: "Non-diabetic < 5.7 / Pre-diabetic 5.7–6.4 / Diabetic ≥ 6.5", values: [6.6, 6.4, 6.1] },
  { id: "fbs", name: "Fasting Glucose", category: "Diabetes", unit: "mg/dL", refLow: 70, refHigh: 100, values: [112, 98, 104] },
  { id: "ldl", name: "LDL Cholesterol", category: "Lipids", unit: "mg/dL", refLow: null, refHigh: 100, values: [138, 131, 118] },
  { id: "hdl", name: "HDL Cholesterol", category: "Lipids", unit: "mg/dL", refLow: 40, refHigh: null, values: [49, 52, 52] },
  { id: "hb", name: "Haemoglobin", category: "Blood count", unit: "g/dL", refLow: 12, refHigh: 15, values: [11.6, 11.8, 12.4] },
];

export const categories = [...new Set(tests.map((t) => t.category))];

export type Latest = {
  value: number;
  date: string;
  previous: number | null;
  direction: Direction | null;
  position: Position | null;
  range: string;
};

export function rangeLabel(t: Pick<Test, "refLow" | "refHigh" | "refText">): string {
  if (t.refLow !== null && t.refHigh !== null) return `${formatNumber(t.refLow)}–${formatNumber(t.refHigh)}`;
  if (t.refHigh !== null) return `Below ${formatNumber(t.refHigh)}`;
  if (t.refLow !== null) return `Above ${formatNumber(t.refLow)}`;
  return t.refText ?? "";
}

export function latest(t: Test): Latest {
  const value = t.values[2]!;
  const previous = t.values[1];
  return {
    value,
    date: formatDate(reportDates[2]),
    previous,
    direction: previous === null ? null : direction(previous, value),
    position: rangePosition(value, null, t.refLow, t.refHigh),
    range: rangeLabel(t),
  };
}

export const positionWords: Record<Position, string> = {
  within: "Within range",
  above: "Above range",
  below: "Below range",
};

export const directionWords: Record<Direction, string> = { up: "Up from", down: "Down from", same: "Same as" };

// Single-test trend screen: TSH over five reports, with one event the user entered.
export const trend = {
  test: tests[0],
  lab: "Meridian Diagnostics",
  points: [
    { date: "2025-03-04", value: 7.9 },
    { date: "2025-07-22", value: 6.4 },
    { date: "2025-11-18", value: 5.1 },
    { date: "2026-03-12", value: 4.6 },
    { date: "2026-09-14", value: 3.8 },
  ],
  events: [{ date: "2025-08-12", label: "Dose changed" }],
};

// Confirm screen: a freshly read report, two rows needing attention.
export const draft = {
  lab: "Meridian Diagnostics",
  date: "2026-09-14",
  attention: [
    { id: "hb", name: "Haemoglobin", original: "HAEMOGLOBIN (Hb)", value: "21.4", unit: "g/dL", range: "12.0 - 15.0", reason: "We couldn't find this number in the PDF. Please check it." },
    { id: "tpo", name: "Anti-TPO", original: "ANTI THYROID PEROXIDASE AB", value: "34", unit: "IU/mL", range: "< 35", reason: "We don't recognise this test name yet. It will be saved under the name printed on the report." },
  ],
  sections: [
    { title: "Thyroid Profile", rows: [
      { id: "tsh", name: "TSH", original: "TSH (Ultrasensitive)", value: "3.8", unit: "µIU/mL", range: "0.35 - 4.94" },
      { id: "ft4", name: "Free T4", original: "FREE THYROXINE (FT4)", value: "1.1", unit: "ng/dL", range: "0.70 - 1.48" },
    ] },
    { title: "Vitamins", rows: [
      { id: "vitd", name: "Vitamin D", original: "25 OH VITAMIN D", value: "26", unit: "ng/mL", range: "30 - 100" },
      { id: "b12", name: "Vitamin B12", original: "VITAMIN B12", value: "412", unit: "pg/mL", range: "187 - 883" },
    ] },
    { title: "Lipid Profile", rows: [
      { id: "ldl", name: "LDL Cholesterol", original: "LDL CHOLESTEROL (Direct)", value: "118", unit: "mg/dL", range: "< 100" },
      { id: "hdl", name: "HDL Cholesterol", original: "HDL CHOLESTEROL", value: "52", unit: "mg/dL", range: "> 40" },
    ] },
  ],
};
