import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { dropRepeatedLines, quickCheck, readPdf } from "@/lib/pdf/extract";
import { looksLikeSomeoneElse, parsePatientHeader, redact } from "@/lib/security/redaction";
import { isGrounded } from "@/lib/domain/grounding";
import { ruleBasedExtract } from "@/lib/ai/providers/mock";
import { buildDraftRows, normaliseValue, resolveTestInput, unknownNames, type Dictionary } from "./pipeline";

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
  it.each([
    ["Patient : Mrs. SUNITA RAO", "SUNITA"], ["Name   SUNITA RAO   Age 61", "SUNITA"], ["Mrs. SUNITA RAO (61Y/F)", "SUNITA"],
    ["DOB : 12/03/1965", "1965"], ["S/O : RAMESH RAO", "RAMESH"], ["UHID.MR123456", "MR123456"], ["Ph 080-26543210", "26543210"],
    ["+91 98 4500 1234", "4500"], ["Aadhaar 1234 5678 9012", "5678"], ["Collected at: 14 Lake View Road", "Lake"],
    ["Address : 14, Lake View Road\nMysuru 570001", "Mysuru"],
  ])("removes %s", (line, secret) => expect(redact(line)).not.toContain(secret));
  it("does not mistake a results row of three 4-digit numbers for an ID", () =>
    expect(redact("Total Leucocyte Count   4200 2000 7000")).toContain("4200 2000 7000"));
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
    // "Mom" is what the family calls her, not a name: no warning, there's nothing to compare
    expect(looksLikeSomeoneElse(h, "Mom")).toBe(false);
    expect(looksLikeSomeoneElse(h, "Amma ji")).toBe(false);
    expect(looksLikeSomeoneElse(h, "Mom Lakshmi")).toBe(true); // a real name is still compared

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
  it("respects the page the model named, and a page that does not exist fails", () => {
    expect(isGrounded("3.8", pages, 2)).toBe(true);
    expect(isGrounded("3.8", pages, 1)).toBe(false);
    expect(isGrounded("3.8", pages, 9)).toBe(false);
  });
  const page = ["Reported On : 10/01/2026 10:45   Page 1 of 2\nAge : 58 Y\nHaemoglobin   13.5   g/dL   12.0 - 15.0\nHBsAg   Non Reactive   Non Reactive\nAnti HCV   Reactive   Non Reactive\nhs-CRP   < 0.15   mg/L   < 1.0"];
  it("the value must be on its own test's line", () => {
    expect(isGrounded("13.5", page, 1, "Haemoglobin", "12.0 - 15.0")).toBe(true);
    for (const stray of ["10", "58", "45", "2026", "1", "2"]) expect(isGrounded(stray, page, 1, "Haemoglobin", "12.0 - 15.0"), stray).toBe(false);
  });
  it("a number that only appears in the range column is not the value", () => {
    expect(isGrounded("12.0", page, 1, "Haemoglobin", "12.0 - 15.0")).toBe(false);
    expect(isGrounded("15.0", page, 1, "Haemoglobin", "12.0 - 15.0")).toBe(false);
  });
  it("a range that wraps over several lines does not hide the value (Total Protein 6.7, 'Adults : 6.7-8.7' further down)", () => {
    const wrapped = ["TOTAL PROTEIN   6.7   g/dL   Umbilical cord : 4.8-8.8   Serum\nPremature : 3.6-6.0\nAdults : 6.7-8.7\nA/G RATIO   2.09   -   1.1-2.2   -   Serum"];
    const range = "Umbilical cord : 4.8-8.8Premature : 3.6-6.0Adults : 6.7-8.7";
    expect(isGrounded("6.7", wrapped, 1, "Total Protein", range)).toBe(true);
    expect(isGrounded("4.8", wrapped, 1, "Total Protein", range)).toBe(false); // only a range endpoint
    expect(isGrounded("2.09", wrapped, 1, "A/G Ratio", null)).toBe(true); // the "-" unit is not a range
  });
  it("does not flip a qualitative result", () => {
    expect(isGrounded("Reactive", page, 1, "HBsAg", "Non Reactive")).toBe(false);
    expect(isGrounded("Non Reactive", page, 1, "HBsAg", "Non Reactive")).toBe(true);
    expect(isGrounded("Reactive", page, 1, "Anti HCV", "Non Reactive")).toBe(true);
    expect(isGrounded("Non Reactive", page, 1, "Anti HCV", "Non Reactive")).toBe(false);
  });
  it("does not drop a comparator", () => {
    expect(isGrounded("0.15", page, 1, "hs-CRP", "< 1.0")).toBe(false);
    expect(isGrounded("<0.15", page, 1, "hs-CRP", "< 1.0")).toBe(true);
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
  const pages = ["Haemoglobin 12.4 g/dL 12.0 - 15.0\nFasting Blood Sugar 5.8 mmol/L 3.9 - 5.5\nSerum Copper 104 µg/dL\nHaemoglobim 12.4 g/dL 12.0 - 15.0"];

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
    expect(rows[2]).toMatchObject({ value_canonical: null, value_numeric: 12.4 });
    expect(rows[2].attention).toContain("unit_unknown");
  });
  it("a test printed twice in one report with the same value is kept once; a different value is kept", () => {
    const rows = buildDraftRows([row({}), row({ section: "LIVER FUNCTION TEST" }), row({ value: "13.9" })], pages, dict);
    expect(rows.map((r) => r.value_raw)).toEqual([rows[0].value_raw, "13.9"]);
  });
  it("a fuzzy or AI match is applied but flagged for the user", () => {
    expect(buildDraftRows([row({ name: "Haemoglobim" })], pages, dict)[0]).toMatchObject({ test_id: "h", attention: ["low_confidence"] });
    expect(buildDraftRows([row({ name: "Serum Copper", value: "104" })], pages, dict, new Map([["serum copper", "g"]]))[0]).toMatchObject({ test_id: "g", attention: ["low_confidence", "unit_unknown"] });
  });
  it("asks the AI only about names the dictionary cannot resolve", () =>
    expect(unknownNames([row({}), row({ name: "Serum Copper" }), row({ name: "Serum Copper" })], dict)).toEqual(["Serum Copper"]));
  it("does not apply a blood-test alias under a urine heading", () => {
    const d: Dictionary = { ...dict, aliases: new Map([...dict.aliases, ["creatinine", "h"]]) };
    const [u] = buildDraftRows([row({ name: "Creatinine", value: "85", unit: "mg/dL", reference_range: null, section: "URINE EXAMINATION" })], ["URINE EXAMINATION\nCreatinine 85 mg/dL"], d);
    expect(u).toMatchObject({ test_id: null, attention: ["unmapped"] });
  });
  it("flags a range or unit the page does not print (possibly supplied by the model)", () => {
    const [x] = buildDraftRows([row({ reference_range: "13.0 - 17.0" })], pages, dict);
    expect(x.attention).toContain("low_confidence");
    const [y] = buildDraftRows([row({ unit: "g/L" })], pages, dict);
    expect(y.attention).toContain("low_confidence");
  });
  it("a decimal comma is not read as a number", () => {
    expect(normaliseValue({ value: "5,6", unit: "g/dL", range: null }, hb, []).value_numeric).toBeNull();
    expect(normaliseValue({ value: "1,50,000", unit: null, range: null }, null, []).value_numeric).toBe(150000);
    expect(normaliseValue({ value: "11,400", unit: null, range: null }, null, []).value_numeric).toBe(11400);
  });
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

describe("type-ahead test matching on Confirm", () => {
  const defs = [{ id: "hb", canonical_name: "Haemoglobin" }, { id: "tsh", canonical_name: "TSH (Thyroid Stimulating Hormone)" }];
  const aliases = new Map([["hb", "hb"], ["haemoglobin", "hb"]]);
  it("accepts an id, a canonical name in any case, or a curated alias", () => {
    expect(resolveTestInput("tsh", defs, aliases)).toBe("tsh");
    expect(resolveTestInput("  haemoglobin ", defs, aliases)).toBe("hb");
    expect(resolveTestInput("Hb", defs, aliases)).toBe("hb");
  });
  it("empty keeps the printed name; unknown text is not guessed", () => {
    expect(resolveTestInput("", defs, aliases)).toBeNull();
    expect(resolveTestInput("Serum Copper", defs, aliases)).toBeUndefined();
  });
});
