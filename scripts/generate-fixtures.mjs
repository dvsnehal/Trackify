// Generates the synthetic lab-report PDFs and their ground-truth JSON (BUILD_PROMPT §11).
//   node scripts/generate-fixtures.mjs
// Everything is fictional: labs, people, IDs, phone numbers, values. Every page carries a
// "SAMPLE - NOT A REAL REPORT" watermark. Truth files are written from the same data that is
// printed, so the two cannot drift apart.
import { chromium } from "@playwright/test";
import { mkdirSync, writeFileSync } from "node:fs";

const OUT = "fixtures/synthetic";
const kamala = { name: "Mrs. KAMALA IYER", age: "58 Y", sex: "Female", id: "MD/24/118204", phone: "+91 98450 01234", address: "14, Lake View Road, Mysuru", ref: "Dr. R. Menon" };
const arjun = { name: "Mr. ARJUN MEHTA", age: "44 Y", sex: "Male", id: "NG-7741-22", phone: "9820012345", address: "Flat 6B, Palm Court, Pune", ref: "Dr. S. Kulkarni" };

// row: [printed name, value, unit, range, flag, expected dictionary slug | null, section]
const thyroid = (tsh, ft4, f) => [["TSH (Ultrasensitive)", tsh, "µIU/mL", "0.35 - 4.94", f, "tsh", "THYROID PROFILE"], ["Free T4", ft4, "ng/dL", "0.70 - 1.48", "", "ft4", "THYROID PROFILE"]];
const series = [
  ["S01", "2025-03-04", [...thyroid("7.90", "0.88", "H"), ["25 OH Vitamin D", "11.2", "ng/mL", "30 - 100", "L", "vitamin_d_25oh", "VITAMINS"], ["HbA1c", "6.8", "%", "Non-diabetic < 5.7 / Pre-diabetic 5.7 - 6.4 / Diabetic >= 6.5", "", "hba1c", "DIABETES"], ["Fasting Blood Sugar", "118", "mg/dL", "70 - 100", "H", "fasting_glucose", "DIABETES"], ["Haemoglobin", "11.2", "g/dL", "12.0 - 15.0", "L", "haemoglobin", "HAEMATOLOGY"]]],
  ["S02", "2025-07-22", [...thyroid("6.40", "0.93", "H"), ["25 OH Vitamin D", "14.0", "ng/mL", "30 - 100", "L", "vitamin_d_25oh", "VITAMINS"], ["Vitamin B12", "198", "pg/mL", "187 - 883", "", "vitamin_b12", "VITAMINS"], ["Fasting Blood Sugar", "112", "mg/dL", "70 - 100", "H", "fasting_glucose", "DIABETES"], ["Haemoglobin", "11.6", "g/dL", "12.0 - 15.0", "L", "haemoglobin", "HAEMATOLOGY"]]],
  ["S03", "2025-11-18", [...thyroid("5.10", "0.98", "H"), ["25 OH Vitamin D", "18.4", "ng/mL", "30 - 100", "L", "vitamin_d_25oh", "VITAMINS"], ["HbA1c", "6.6", "%", "Non-diabetic < 5.7 / Pre-diabetic 5.7 - 6.4 / Diabetic >= 6.5", "", "hba1c", "DIABETES"], ["Fasting Blood Sugar", "109", "mg/dL", "70 - 100", "H", "fasting_glucose", "DIABETES"], ["LDL Cholesterol", "138", "mg/dL", "< 100", "H", "ldl_cholesterol", "LIPID PROFILE"], ["HDL Cholesterol", "49", "mg/dL", "> 40", "", "hdl_cholesterol", "LIPID PROFILE"]]],
  ["S04", "2026-03-12", [...thyroid("4.60", "1.04", ""), ["25 OH Vitamin D", "22.7", "ng/mL", "30 - 100", "L", "vitamin_d_25oh", "VITAMINS"], ["Vitamin B12", "455", "pg/mL", "187 - 883", "", "vitamin_b12", "VITAMINS"], ["HbA1c", "6.4", "%", "Non-diabetic < 5.7 / Pre-diabetic 5.7 - 6.4 / Diabetic >= 6.5", "", "hba1c", "DIABETES"], ["Fasting Blood Sugar", "98", "mg/dL", "70 - 100", "", "fasting_glucose", "DIABETES"], ["Haemoglobin", "11.8", "g/dL", "12.0 - 15.0", "L", "haemoglobin", "HAEMATOLOGY"]]],
  ["S05", "2026-09-14", [...thyroid("3.80", "1.10", ""), ["25 OH Vitamin D", "26.3", "ng/mL", "30 - 100", "L", "vitamin_d_25oh", "VITAMINS"], ["Vitamin B12", "412", "pg/mL", "187 - 883", "", "vitamin_b12", "VITAMINS"], ["HbA1c", "6.1", "%", "Non-diabetic < 5.7 / Pre-diabetic 5.7 - 6.4 / Diabetic >= 6.5", "", "hba1c", "DIABETES"], ["Fasting Blood Sugar", "104", "mg/dL", "70 - 100", "H", "fasting_glucose", "DIABETES"], ["LDL Cholesterol", "118", "mg/dL", "< 100", "H", "ldl_cholesterol", "LIPID PROFILE"], ["HDL Cholesterol", "52", "mg/dL", "> 40", "", "hdl_cholesterol", "LIPID PROFILE"], ["Haemoglobin", "12.4", "g/dL", "12.0 - 15.0", "", "haemoglobin", "HAEMATOLOGY"]]],
];

const cbc = [
  ["Haemoglobin (Hb)", "12.9", "gm/dL", "12.0 - 15.0", "", "haemoglobin"], ["Total RBC Count", "4.52", "mill/cumm", "3.8 - 4.8", "", "rbc_count"],
  ["Total Leucocyte Count (TLC)", "11,400", "/cumm", "4,000 - 10,000", "H", "wbc_count"], ["Platelet Count", "2.85", "lakhs/cumm", "1.5 - 4.1", "", "platelet_count"],
  ["Packed Cell Volume (PCV)", "39.4", "%", "36 - 46", "", "pcv"], ["MCV", "87.2", "fL", "83 - 101", "", "mcv"], ["MCH", "28.5", "pg", "27 - 32", "", "mch"], ["MCHC", "32.7", "g/dL", "31.5 - 34.5", "", "mchc"],
  ["RDW-CV", "13.1", "%", "11.6 - 14.0", "", "rdw_cv"], ["Neutrophils", "72", "%", "40 - 80", "", "neutrophils"], ["Lymphocytes", "19", "%", "20 - 40", "L", "lymphocytes"],
  ["Monocytes", "6", "%", "2 - 10", "", "monocytes"], ["Eosinophils", "3", "%", "1 - 6", "", "eosinophils"], ["Basophils", "0", "%", "< 2", "", "basophils"], ["ESR (Westergren)", "28", "mm/1st hr", "0 - 20", "H", "esr"],
].map((r) => [...r, "COMPLETE BLOOD COUNT"]);

const liver = [["Bilirubin Total", "0.8", "mg/dL", "0.3 - 1.2", "", "bilirubin_total"], ["Bilirubin Direct", "0.2", "mg/dL", "< 0.3", "", "bilirubin_direct"], ["SGOT (AST)", "34", "U/L", "< 35", "", "sgot_ast"], ["SGPT (ALT)", "52", "U/L", "< 45", "H", "sgpt_alt"], ["Alkaline Phosphatase", "96", "U/L", "30 - 120", "", "alp"], ["Total Protein", "7.1", "g/dL", "6.4 - 8.3", "", "total_protein"], ["Albumin", "4.2", "g/dL", "3.5 - 5.2", "", "albumin"], ["Globulin", "2.9", "g/dL", "2.0 - 3.5", "", "globulin"], ["A/G Ratio", "1.45", "", "1.1 - 2.2", "", "ag_ratio"]].map((r) => [...r, "LIVER FUNCTION TEST"]);
const kidney = [["Blood Urea", "31", "mg/dL", "17 - 43", "", "urea"], ["Serum Creatinine", "0.92", "mg/dL", "0.55 - 1.02", "", "creatinine"], ["Uric Acid", "6.4", "mg/dL", "2.6 - 6.0", "H", "uric_acid"], ["Sodium", "139", "mEq/L", "136 - 145", "", "sodium"], ["Potassium", "4.3", "mEq/L", "3.5 - 5.1", "", "potassium"], ["Chloride", "102", "mEq/L", "98 - 107", "", "chloride"], ["Calcium", "9.1", "mg/dL", "8.6 - 10.2", "", "calcium"]].map((r) => [...r, "KIDNEY FUNCTION TEST"]);
const lipids = [["Total Cholesterol", "212", "mg/dL", "Desirable < 200 / Borderline 200 - 239 / High >= 240", "", "total_cholesterol"], ["Triglycerides", "164", "mg/dL", "< 150", "H", "triglycerides"], ["HDL Cholesterol", "47", "mg/dL", "> 40", "", "hdl_cholesterol"], ["LDL Cholesterol", "132", "mg/dL", "< 100", "H", "ldl_cholesterol"], ["VLDL Cholesterol", "33", "mg/dL", "< 30", "H", "vldl_cholesterol"], ["TC/HDL Ratio", "4.5", "", "< 5.0", "", "tc_hdl_ratio"]].map((r) => [...r, "LIPID PROFILE"]);

const fixtures = [
  ...series.map(([id, date, rows]) => ({ id, lab: "Meridian Diagnostics", patient: kamala, collected: date, reported: date, layout: "A", rows })),
  { id: "S06", lab: "Northgate Pathology Labs", patient: kamala, collected: "2026-01-09", reported: "2026-01-10", layout: "B", rows: cbc },
  { id: "S07", lab: "Meridian Diagnostics", patient: kamala, collected: "2026-05-20", reported: "2026-05-21", layout: "A", pageBreakEvery: 13, rows: [...cbc, ...liver, ...kidney, ...lipids] },
  { id: "S08", lab: "Harbourline Clinical Laboratory", patient: kamala, collected: "2026-06-30", reported: "2026-06-30", layout: "A", rows: [
    ["Glucose, Fasting", "5.8", "mmol/L", "3.9 - 5.5", "H", "fasting_glucose", "BIOCHEMISTRY"], ["Creatinine, Serum", "78", "µmol/L", "49 - 90", "", "creatinine", "BIOCHEMISTRY"],
    ["Cholesterol, Total", "5.4", "mmol/L", "< 5.2", "H", "total_cholesterol", "BIOCHEMISTRY"], ["Hemoglobin", "124", "g/L", "120 - 150", "", "haemoglobin", "HAEMATOLOGY"], ["Calcium, Total", "2.31", "mmol/L", "2.15 - 2.55", "", "calcium", "BIOCHEMISTRY"]] },
  { id: "S09", lab: "Northgate Pathology Labs", patient: kamala, collected: "2026-08-02", reported: "2026-08-02", layout: "B", rows: [
    ["hs-CRP", "<0.15", "mg/L", "< 1.0", "", "hs_crp", "IMMUNOLOGY"], ["HBsAg", "Non Reactive", "", "Non Reactive", "", "hbsag", "SEROLOGY"],
    ["Urine Glucose", "Negative", "", "Negative", "", "urine_glucose", "URINE ROUTINE"], ["Urine Protein", "Trace", "", "Negative", "", "urine_protein", "URINE ROUTINE"],
    ["Urine Ketones", "Negative", "", "Negative", "", "urine_ketones", "URINE ROUTINE"], ["Urine pH", "6.0", "", "5.0 - 8.0", "", "urine_ph", "URINE ROUTINE"], ["Serum Ferritin", ">1000", "ng/mL", "13 - 150", "H", "ferritin", "IMMUNOLOGY"]] },
  { id: "S10", lab: "Harbourline Clinical Laboratory", patient: kamala, collected: "2026-10-05", reported: "2026-10-06", layout: "A", rows: [
    ["Hb", "12.1", "g/dL", "12.0 - 15.0", "", "haemoglobin", "ROUTINE"], ["S. Creatinine", "0.88", "mg/dL", "0.55 - 1.02", "", "creatinine", "ROUTINE"], ["SGPT/ALT", "41", "IU/L", "< 45", "", "sgpt_alt", "ROUTINE"],
    ["Vit D Total", "24.9", "ng/mL", "30 - 100", "L", "vitamin_d_25oh", "ROUTINE"], ["Vit B12", "389", "pg/mL", "187 - 883", "", "vitamin_b12", "ROUTINE"], ["Glycosylated Haemoglobin", "6.2", "%", "< 5.7", "H", "hba1c", "ROUTINE"],
    ["Serum Copper", "104", "µg/dL", "80 - 155", "", null, "ROUTINE"], ["Anti Thyroid Peroxidase Ab", "34", "IU/mL", "< 35", "", null, "ROUTINE"]] },
  { id: "S11", lab: "Sunrise Health Checkup Centre", patient: kamala, collected: "2026-02-14", reported: "2026-02-14", layout: "C", rows: [
    ["Haemoglobin", "11.9", "g/dL", "12.0 - 15.0", "L", "haemoglobin", "HAEMOGRAM"], ["Platelet Count", "312", "10^3/µL", "150 - 410", "", "platelet_count", "HAEMOGRAM"],
    ["Random Blood Sugar", "142", "mg/dL", "70 - 140", "H", "random_glucose", "BIOCHEMISTRY"], ["Serum Iron", "58", "µg/dL", "50 - 170", "", "serum_iron", "IRON STUDIES"], ["TIBC", "388", "µg/dL", "250 - 450", "", "tibc", "IRON STUDIES"]] },
  { id: "S12", lab: "Northgate Pathology Labs", patient: arjun, collected: "2026-07-11", reported: "2026-07-12", layout: "B", rows: [
    ["Haemoglobin (Hb)", "14.6", "gm/dL", "13.0 - 17.0", "", "haemoglobin", "COMPLETE BLOOD COUNT"], ...lipids, ["PSA Total", "1.24", "ng/mL", "< 4.0", "", "psa_total", "IMMUNOLOGY"]] },
  { id: "S13", lab: "Meridian Diagnostics", patient: kamala, collected: "2026-04-02", reported: "2026-04-02", layout: "A", imageOnly: true, rows: [["Haemoglobin", "12.0", "g/dL", "12.0 - 15.0", "", "haemoglobin", "HAEMATOLOGY"]] },
];

const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const dmy = (iso) => { const [y, m, d] = iso.split("-"); return `${d}/${m}/${y}`; };
const flagMark = (f) => (f === "H" ? "H" : f === "L" ? "L" : "");

function header(f) {
  const p = f.patient;
  return `<div class="hdr"><div class="lab">${esc(f.lab)}</div><div class="sub">NABL-style demo layout · fictional laboratory</div>
  <table class="meta"><tr><td>Patient Name : ${esc(p.name)}</td><td>Lab No : ${esc(p.id)}</td></tr>
  <tr><td>Age / Sex : ${esc(p.age)} / ${esc(p.sex)}</td><td>Collected On : ${dmy(f.collected)}</td></tr>
  <tr><td>Ref. By : ${esc(p.ref)}</td><td>Reported On : ${dmy(f.reported)}</td></tr>
  <tr><td>Phone : ${esc(p.phone)}</td><td>Address : ${esc(p.address)}</td></tr></table></div>`;
}

function body(f) {
  const sections = [];
  for (const r of f.rows) {
    const last = sections[sections.length - 1];
    if (last && last.title === r[6]) last.rows.push(r); else sections.push({ title: r[6], rows: [r] });
  }
  let n = 0;
  const brk = () => (f.pageBreakEvery && ++n % f.pageBreakEvery === 0 ? '</tbody></table><div class="pb"></div>' + header(f) + tableHead(f) : "");
  if (f.layout === "C") {
    return sections.map((s) => `<h3>${esc(s.title)}</h3>` + s.rows.map((r) => `<p class="c">${esc(r[0])} : <b>${esc(r[1])}</b> ${esc(r[2])} ${flagMark(r[4]) ? `[${flagMark(r[4])}]` : ""} &nbsp;&nbsp;&nbsp;&nbsp; (Ref: ${esc(r[3])})</p>`).join("")).join("");
  }
  return tableHead(f) + sections.map((s) => `<tr><td class="sec" colspan="6">${esc(s.title)}</td></tr>` + s.rows.map((r) => (f.layout === "B"
    ? `<tr><td>${esc(r[0])}</td><td class="v">${esc(r[1])}</td><td>${flagMark(r[4])}</td><td>${esc(r[3])}</td><td>${esc(r[2])}</td><td class="m">Automated</td></tr>`
    : `<tr><td>${esc(r[0])}</td><td class="v">${esc(r[1])} ${flagMark(r[4]) ? `<b>${flagMark(r[4])}</b>` : ""}</td><td>${esc(r[2])}</td><td>${esc(r[3])}</td></tr>`) + brk()).join("")).join("") + "</tbody></table>";
}

function tableHead(f) {
  return f.layout === "B"
    ? '<table class="res"><thead><tr><th>Investigation</th><th>Observed Value</th><th>Flag</th><th>Biological Reference Interval</th><th>Units</th><th>Method</th></tr></thead><tbody>'
    : '<table class="res"><thead><tr><th>Test Name</th><th>Result</th><th>Unit</th><th>Reference Range</th></tr></thead><tbody>';
}

const html = (f) => `<!doctype html><html><head><meta charset="utf-8"><style>
  @page { size: A4; margin: 16mm 14mm 20mm; }
  body { font: 11pt Arial, Helvetica, sans-serif; color: #111; }
  .lab { font-size: 18pt; font-weight: bold; } .sub { color: #555; font-size: 9pt; margin-bottom: 8px; }
  .meta { width: 100%; border-top: 2px solid #111; border-bottom: 1px solid #111; margin-bottom: 14px; } .meta td { padding: 3px 0; width: 50%; }
  .res { width: 100%; border-collapse: collapse; } .res th { text-align: left; border-bottom: 1px solid #111; padding: 5px 16px 5px 0; } .res td { padding: 5px 16px 5px 0; vertical-align: top; }
  .sec { font-weight: bold; padding-top: 14px !important; } .v { font-weight: bold; } .m { color: #555; } h3 { margin: 16px 0 4px; } .c { margin: 6px 0; }
  .pb { break-after: page; } .foot { position: fixed; bottom: -12mm; left: 0; right: 0; font-size: 8pt; color: #555; text-align: center; }
  .wm { position: fixed; top: 44%; left: 0; right: 0; text-align: center; font-size: 30pt; font-weight: bold; color: rgba(200,0,0,.16); transform: rotate(-24deg); }
</style></head><body>
<div class="wm">SAMPLE — NOT A REAL REPORT</div>
<div class="foot">${esc(f.lab)} · fictional laboratory · SAMPLE — NOT A REAL REPORT · Fixture ${f.id}</div>
${header(f)}${body(f)}<p style="margin-top:18px;font-size:9pt;color:#555">*** End of Report ***</p></body></html>`;

mkdirSync(OUT, { recursive: true });
const browser = await chromium.launch();
const page = await browser.newPage();
for (const f of fixtures) {
  await page.setContent(html(f));
  if (f.imageOnly) {
    // A "scanned" report: the page is a picture, so there is no text layer.
    const png = await page.screenshot({ fullPage: true });
    await page.setContent(`<style>@page{size:A4;margin:0}body{margin:0}img{width:100%}</style><img src="data:image/png;base64,${png.toString("base64")}">`);
  }
  await page.pdf({ path: `${OUT}/${f.id}.pdf`, format: "A4", printBackground: true });
  const truth = {
    fixture: f.id, lab_name: f.lab, report_date: f.reported, collected_date: f.collected, layout: f.layout, scanned: Boolean(f.imageOnly),
    patient_is_default_profile: f.patient === kamala,
    results: f.imageOnly ? [] : f.rows.map(([name, value, unit, range, flag, slug, section]) => ({ name, value, unit: unit || null, range, flag: flag || null, slug, section })),
  };
  writeFileSync(`${OUT}/${f.id}.truth.json`, JSON.stringify(truth, null, 2) + "\n");
  console.log(`${f.id}: ${truth.results.length} results${f.imageOnly ? " (image only)" : ""}`);
}
await browser.close();
