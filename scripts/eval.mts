// Extraction eval (BUILD_PROMPT §11).
//   npm run eval -- --mock        rule-based offline reader (no network, no cost)
//   npm run eval                  the configured provider (needs AI_API_KEY; counts against free-tier limits)
//   npm run eval -- --private     run on fixtures/private/*.pdf, results only to eval/private/ (gitignored)
// Needs the local Supabase stack for the dictionary.
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { createClient } from "@supabase/supabase-js";
import { extractReport, mapTestName, usingRealProvider } from "../lib/ai/aiService";
import { ruleBasedExtract } from "../lib/ai/providers/mock";
import type { ExtractOutput } from "../lib/ai/schemas";
import { isGrounded } from "../lib/domain/grounding";
import { normalizeAlias } from "../lib/normalize/alias";
import { normalizeUnit } from "../lib/normalize/units";
import { dropRepeatedLines, readPdf } from "../lib/pdf/extract";
import { loadDictionary } from "../lib/reports/dictionary";
import { buildDraftRows, unknownNames } from "../lib/reports/pipeline";
import { redact } from "../lib/security/redaction";
import type { Database } from "../lib/supabase/database.types";

process.loadEnvFile(".env.local");
const args = new Set(process.argv.slice(2));
const mock = args.has("--mock") || !usingRealProvider();
const priv = args.has("--private");
const dir = priv ? "fixtures/private" : "fixtures/synthetic";
const outDir = priv ? "eval/private" : "eval";

const supabase = createClient<Database>(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, { auth: { persistSession: false } });
const dict = await loadDictionary(supabase);
const slugOf = (id: string | null) => (id ? dict.tests.get(id)?.slug ?? null : null);
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const squash = (s: string | null | undefined) => (s ?? "").replace(/\s+/g, " ").replace(/[–—]/g, "-").trim().toLowerCase();

type Truth = { fixture: string; lab_name: string; report_date: string; collected_date: string; scanned: boolean; results: { name: string; value: string; unit: string | null; range: string; flag: string | null; slug: string | null }[] };
const fields = ["value", "unit", "mapping", "range", "flag"] as const;
const total = { rows: 0, found: 0, extra: 0, ungrounded: 0, unmapped: 0, dictionaryHits: 0, aiMapCalls: 0, aiExtractCalls: 0, redactionLosses: 0, dates: 0, labs: 0, reports: 0, ...Object.fromEntries(fields.map((f) => [f, 0])) } as Record<string, number>;
const lines: string[] = [];
const problems: string[] = [];

const pdfs = existsSync(dir) ? readdirSync(dir).filter((f) => f.endsWith(".pdf")).sort() : [];
for (const file of pdfs) {
  const read = await readPdf(new Uint8Array(readFileSync(`${dir}/${file}`)));
  const truthPath = `${dir}/${file.replace(/\.pdf$/, ".truth.json")}`;
  const truth: Truth | null = existsSync(truthPath) ? JSON.parse(readFileSync(truthPath, "utf8")) : null;
  if (!read.ok) { lines.push(`| ${file} | could not be read (${read.problem}) | | | | | | |`); continue; }
  if (read.pdf.scanned) {
    lines.push(`| ${file} | detected as scanned: ${truth?.scanned === false ? "WRONG" : "correct, skipped"} | | | | | | |`);
    continue;
  }
  const redacted = dropRepeatedLines(read.pdf.pages.map((p) => redact(p))).join("\f");
  let out: ExtractOutput | null;
  if (mock) out = ruleBasedExtract(redacted);
  else {
    total.aiExtractCalls++;
    const res = await extractReport(redacted);
    out = res.output;
    if (!out) problems.push(`${file}: extraction failed (${res.run.error_code})`);
    await sleep(4500); // stay well inside free-tier requests-per-minute
  }
  if (!out) { lines.push(`| ${file} | extraction failed | | | | | | |`); continue; }

  const aiMapped = new Map<string, string | null>();
  const unknown = unknownNames(out.results, dict);
  total.dictionaryHits += out.results.length - out.results.filter((r) => unknown.includes(r.name)).length;
  if (!mock) {
    for (const name of unknown) {
      total.aiMapCalls++;
      const res = await mapTestName(name, dict.definitions.map((d) => ({ slug: d.slug, name: d.canonical_name })));
      const hit = dict.definitions.find((d) => d.slug === res.output?.slug);
      aiMapped.set(normalizeAlias(name), hit?.id ?? null);
      await sleep(4500);
    }
  }
  const rows = buildDraftRows(out.results, read.pdf.pages, dict, aiMapped);
  total.reports++;
  total.ungrounded += rows.filter((r) => !r.grounding_ok).length;
  total.unmapped += rows.filter((r) => !r.test_id).length;

  if (!truth) { lines.push(`| ${file} | ${rows.length} rows (no truth file) | | | | | ${rows.filter((r) => !r.grounding_ok).length} | ${rows.filter((r) => !r.test_id).length} |`); continue; }
  const score = Object.fromEntries(fields.map((f) => [f, 0])) as Record<(typeof fields)[number], number>;
  const used = new Set<number>();
  let found = 0;
  for (const t of truth.results) {
    if (!isGrounded(t.value, redacted.split("\f"))) total.redactionLosses++; // a result value must survive redaction
    const i = rows.findIndex((r, idx) => !used.has(idx) && normalizeAlias(r.original_name) === normalizeAlias(t.name));
    if (i < 0) { problems.push(`${file}: missed "${t.name}"`); continue; }
    used.add(i);
    found++;
    const r = rows[i];
    const ok = {
      value: squash(r.value_raw) === squash(t.value),
      unit: normalizeUnit(r.unit_raw) === normalizeUnit(t.unit),
      mapping: slugOf(r.test_id) === t.slug,
      range: squash(r.ref_text) === squash(t.range),
      flag: (r.lab_flag ?? null) === (t.flag ?? null),
    };
    for (const f of fields) {
      if (ok[f]) score[f]++;
      else problems.push(`${file}: "${t.name}" ${f} differs`); // names only: never print values from private reports
    }
  }
  const n = truth.results.length;
  total.rows += n; total.found += found; total.extra += rows.length - found;
  for (const f of fields) total[f] += score[f];
  if (out.report_date === truth.report_date && (out.collected_date ?? truth.collected_date) === truth.collected_date) total.dates++;
  if (squash(out.lab_name) === squash(truth.lab_name)) total.labs++;
  lines.push(`| ${file} | ${found}/${n} | ${fields.map((f) => `${score[f]}/${n}`).join(" | ")} | ${rows.filter((r) => !r.grounding_ok).length} | ${rows.length - found} |`);
}

const pct = (a: number, b: number) => (b ? `${((100 * a) / b).toFixed(1)}%` : "n/a");
const provider = mock ? "mock (rule-based offline reader, rules-v1)" : `${process.env.AI_PROVIDER} / ${process.env.AI_MODEL}`;
const report = `# Extraction eval

- Run: ${new Date().toISOString().slice(0, 16).replace("T", " ")} UTC
- Provider: ${provider}
- Fixtures: ${dir} (${pdfs.length} PDFs, ${total.reports} read as text reports)
${mock ? "- The mock provider is a small rule-based reader, not an AI model. These numbers measure that reader plus the deterministic pipeline (dictionary mapping, parsing, grounding) on tidy synthetic layouts. They say nothing about how a real model performs, or about real lab PDFs.\n" : ""}
## Field-level accuracy (exact match, over ${total.rows} expected results)

| Field | Correct | Accuracy | Target |
|---|---|---|---|
| Result found (by printed name) | ${total.found}/${total.rows} | ${pct(total.found, total.rows)} | |
| Value | ${total.value}/${total.rows} | ${pct(total.value, total.rows)} | ≥ 95% |
| Unit | ${total.unit}/${total.rows} | ${pct(total.unit, total.rows)} | ≥ 95% |
| Test mapping | ${total.mapping}/${total.rows} | ${pct(total.mapping, total.rows)} | ≥ 95% |
| Reference range text | ${total.range}/${total.rows} | ${pct(total.range, total.rows)} | |
| Lab flag | ${total.flag}/${total.rows} | ${pct(total.flag, total.rows)} | |
| Report + collection dates | ${total.dates}/${total.reports} reports | ${pct(total.dates, total.reports)} | |
| Lab name | ${total.labs}/${total.reports} reports | ${pct(total.labs, total.reports)} | |

## Pipeline

- Rows that failed the grounding check: ${total.ungrounded}
- Rows returned that are not in the truth file (extra): ${total.extra}
- Rows left unmapped: ${total.unmapped}
- Names resolved by the dictionary: ${total.dictionaryHits}
- AI calls made: ${total.aiExtractCalls} extraction, ${total.aiMapCalls} name-mapping
- Expected values lost to redaction: ${total.redactionLosses}

## Per fixture

| File | Found | Value | Unit | Mapping | Range | Flag | Ungrounded | Extra |
|---|---|---|---|---|---|---|---|---|
${lines.join("\n")}

## Differences

${problems.length ? problems.map((p) => `- ${p}`).join("\n") : "None."}
`;
mkdirSync(outDir, { recursive: true });
writeFileSync(`${outDir}/report.md`, report);
console.log(report.split("## Per fixture")[0]);
console.log(`Full report: ${outDir}/report.md (${problems.length} differences)`);
