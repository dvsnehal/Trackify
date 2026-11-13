import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { dropRepeatedLines, quickCheck, readPdf } from "@/lib/pdf/extract";
import { looksLikeSomeoneElse, parsePatientHeader, redact } from "@/lib/security/redaction";
import { isGrounded } from "@/lib/domain/grounding";
import { ruleBasedExtract } from "@/lib/ai/providers/mock";
import { buildDraftRows, normaliseValue, unknownNames, type Dictionary } from "./pipeline";

const pdf = (id: string) => new Uint8Array(readFileSync(`fixtures/synthetic/${id}.pdf`));
const truth = (id: string) => JSON.parse(readFileSync(`fixtures/synthetic/${id}.truth.json`, "utf8")) as { results: { name: string; value: string }[] };

describe("file validation and PDF text", () => {
  it("rejects a file that is not a PDF", () => expect(quickCheck(new TextEncoder().encode("PK\u0003\u0004 not a pdf"))).toBe("not_pdf"));
  it("rejects a file over 10 MB", () => expect(quickCheck(new Uint8Array(10 * 1024 * 1024 + 1))).toBe("too_large"));
  it("rejects a corrupt PDF without throwing", async () =>
    expect(await readPdf(new TextEncoder().encode("%PDF-1.7\nthis is not really a pdf"))).toEqual({ ok: false, problem: "unreadable" }));
  it("reads a text PDF page by page and hashes it", async () => {
    const r = await readPdf(pdf("S07"));
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.pdf.pageCount).toBeGreaterThanOrEqual(3);
    expect(r.pdf.scanned).toBe(false);
    expect(r.pdf.sha256).toMatch(/^[0-9a-f]{64}$/);
    expect(r.pdf.pages.join("\n")).toContain("Serum Creatinine");
  });
  it("flags an image-only PDF as scanned", async () => {
    const r = await readPdf(pdf("S13"));
    expect(r.ok && r.pdf.scanned).toBe(true);
  });
  it("keeps only the first copy of a repeated header", () => {
    const pages = dropRepeatedLines(["Lab X\nHb 12", "Lab X\nTSH 3", "Lab X\nB12 400"]);
    expect(pages).toEqual(["Lab X\nHb 12", "TSH 3", "B12 400"]);
  });
});

describe("redaction (best-effort)", () => {
  const header = "Patient Name : Mrs. KAMALA IYER   Lab No : MD/24/118204\nAge / Sex : 58 Y / Female   Collected On : 09/01/2026\nRef. By : Dr. R. Menon   Reported On : 10/01/2026\nPhone : +91 98450 01234   Address : 14, Lake View Road, Mysuru\nEmail: kamala@example.test";
  const out = redact(header + "\nHaemoglobin   12.9   12.0 - 15.0   gm/dL\nPlatelet Count   250000   /cumm");
  it("removes labelled identifiers", () => {
    for (const secret of ["KAMALA", "IYER", "MD/24/118204", "Menon", "98450", "Lake View", "kamala@example.test"]) expect(out).not.toContain(secret);
  });
  it("keeps dates, age and every result", () => {
    for (const kept of ["58 Y", "09/01/2026", "Haemoglobin   12.9   12.0 - 15.0   gm/dL", "250000"]) expect(out).toContain(kept);
  });
  it("removes the profile's name even without a label", () =>
    expect(redact("Report for SUNITA RAO, 61", ["Sunita Rao"])).toBe("Report for [removed] [removed], 61"));
  it("removes a bare phone number but not a result", () => {
    expect(redact("Call 9820012345 for queries")).toBe("Call [removed] for queries");
    expect(redact("Platelet Count 150000 /cumm")).toContain("150000");
  });
  it("never loses a result value on any fixture", async () => {
    for (const id of ["S01", "S06", "S07", "S08", "S09", "S10", "S11", "S12"]) {
      const r = await readPdf(pdf(id));
      if (!r.ok) throw new Error(id);
      const redacted = r.pdf.pages.map((p) => redact(p, ["Kamala Iyer"]));
      for (const t of truth(id).results) expect(isGrounded(t.value, redacted), `${id} ${t.name}`).toBe(true);
      expect(redacted.join("\n")).not.toMatch(/KAMALA|IYER|ARJUN|MEHTA|98450|9820012345|Lake View|Palm Court/);
    }
  });
  it("reads the patient line locally and spots a different person", () => {
    const h = parsePatientHeader(header);
    expect(h).toEqual({ name: "KAMALA IYER", age: 58, sex: "female" });
    expect(looksLikeSomeoneElse(h, "Kamala")).toBe(false);
    expect(looksLikeSomeoneElse(h, "Arjun Mehta")).toBe(true);
    expect(looksLikeSomeoneElse({ name: null, age: null, sex: null }, "Arjun")).toBe(false);
  });
});

describe("grounding", () => {
  const pages = ["Hb 15.2 g/dL\nTLC 1,50,000 /cumm\nCRP < 0.15 mg/L\nHBsAg Non Reactive", "TSH 3.8"];
  it("finds values that are printed", () => {
    expect(isGrounded("15.2", pages)).toBe(true);
    expect(isGrounded("150000", pages)).toBe(true);
    expect(isGrounded("<0.15", pages)).toBe(true);
    expect(isGrounded("Non Reactive", pages)).toBe(true);
  });
  it("does not match part of another number", () => {
    expect(isGrounded("5", pages)).toBe(false);
    expect(isGrounded("15", pages)).toBe(false);
    expect(isGrounded("5.2", pages)).toBe(false);
    expect(isGrounded("3", pages)).toBe(false);
  });
  it("rejects an invented value", () => expect(isGrounded("21.4", pages)).toBe(false));
  it("respects the page the model named", () => {
    expect(isGrounded("3.8", pages, 2)).toBe(true);
    expect(isGrounded("3.8", pages, 1)).toBe(false);
  });
});

describe("pipeline", () => {
  const glucose = { id: "g", slug: "fasting_glucose", canonical_unit: "mg/dL", value_type: "numeric" };
  const hb = { id: "h", slug: "haemoglobin", canonical_unit: "g/dL", value_type: "numeric" };
  const dict: Dictionary = {
    tests: new Map([["g", glucose], ["h", hb]]),
    aliases: new Map([["fasting blood sugar", "g"], ["haemoglobin", "h"]]),
    conversions: new Map([["g", [{ from_unit: "mmol/l", factor: 1 / 0.0555, offset: 0 }]]]),
  };
  const row = (o: object) => ({ name: "Haemoglobin", value: "12.4", unit: "g/dL", reference_range: "12.0 - 15.0", flag: null, section: null, page: 1, ...o });
  const pages = ["Haemoglobin 12.4 g/dL 12.0 - 15.0\nFasting Blood Sugar 5.8 mmol/L 3.9 - 5.5\nSerum Copper 104\nHaemoglobim 12.4"];

  it("maps, parses and grounds a clean row with nothing to flag", () => {
    const [r] = buildDraftRows([row({})], pages, dict);
    expect(r).toMatchObject({ test_id: "h", value_numeric: 12.4, value_canonical: 12.4, unit_canonical: "g/dL", ref_low: 12, ref_high: 15, grounding_ok: true, attention: [] });
  });
  it("converts the value AND its range to the canonical unit", () => {
    const [r] = buildDraftRows([row({ name: "Fasting Blood Sugar", value: "5.8", unit: "mmol/L", reference_range: "3.9 - 5.5" })], pages, dict);
    expect(r).toMatchObject({ value_numeric: 5.8, value_canonical: 104.5, unit_canonical: "mg/dL", ref_low: 70.27, ref_high: 99.1, value_raw: "5.8", unit_raw: "mmol/L" });
  });
  it("flags an invented value, an unknown name and an unknown unit", () => {
    const rows = buildDraftRows([row({ value: "21.4" }), row({ name: "Serum Copper", value: "104", unit: "µg/dL" }), row({ unit: "stones" })], pages, dict);
    expect(rows[0]).toMatchObject({ grounding_ok: false, attention: ["ungrounded"] });
    expect(rows[1]).toMatchObject({ test_id: null, attention: ["unmapped"], value_canonical: 104 });
    expect(rows[2]).toMatchObject({ attention: ["unit_unknown"], value_canonical: null, value_numeric: 12.4 });
  });
  it("a fuzzy or AI match is applied but flagged for the user", () => {
    expect(buildDraftRows([row({ name: "Haemoglobim" })], pages, dict)[0]).toMatchObject({ test_id: "h", attention: ["low_confidence"] });
    expect(buildDraftRows([row({ name: "Serum Copper", value: "104" })], pages, dict, new Map([["serum copper", "g"]]))[0]).toMatchObject({ test_id: "g", attention: ["low_confidence", "unit_unknown"] });
  });
  it("asks the AI only about names the dictionary cannot resolve", () =>
    expect(unknownNames([row({}), row({ name: "Serum Copper" }), row({ name: "Serum Copper" })], dict)).toEqual(["Serum Copper"]));
  it("keeps qualitative results as text", () =>
    expect(normaliseValue({ value: "Negative", unit: null, range: "Negative" }, null, [])).toMatchObject({ value_numeric: null, value_text: "Negative", value_canonical: null }));
});

describe("offline reader (mock provider)", () => {
  it("reads rows in different column orders, with flags, comparators and qualitative values", async () => {
    const r = await readPdf(pdf("S09"));
    if (!r.ok) throw new Error();
    const out = ruleBasedExtract(r.pdf.pages.join("\f"));
    expect(out.report_date).toBe("2026-08-02");
    expect(out.results.find((x) => x.name === "hs-CRP")).toMatchObject({ value: "<0.15", unit: "mg/L", reference_range: "< 1.0" });
    expect(out.results.find((x) => x.name === "Urine Protein")).toMatchObject({ value: "Trace", reference_range: "Negative" });
    expect(out.results.find((x) => x.name === "Serum Ferritin")).toMatchObject({ value: ">1000", flag: "H" });
  });
});
