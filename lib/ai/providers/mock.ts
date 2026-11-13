import { parseValue } from "@/lib/normalize/values";
import type { ExtractOutput, ExtractedResult } from "../schemas";
import type { AIProvider, GenerateRequest, GenerateResponse } from "./types";

// The offline stand-in used when AI_API_KEY is not set (§1A). No network, no cost.
// For extraction it is a small rule-based reader of table rows: good enough for tidy text PDFs and
// the synthetic fixtures, far weaker than a real model on messy layouts. Everything it returns
// still goes through grounding and the Confirm screen. Name mapping answers "unknown" and summary
// phrasing answers with nothing, so the dictionary and the template are used.

const UNIT = /^(%|[a-zµμ]{1,6}\/[a-zµμ0-9. ^]{1,12}|\/[a-zµμ]{1,6}|[a-zµμ]{0,5}IU\/m?L|U\/L|fL|pg|g%|mg%|10\^\d\/[a-zµμ]+|(?:mill|lakhs?|thou)\/cumm|mm\/1st hr|mL\/min\/1\.73m[²2]?)$/i;
const RANGE = /^(?:[<>]=?\s*)?\d[\d,.]*(?:\s*(?:-|–|to)\s*\d[\d,.]*)?$|^(?:up\s*to|below|above)\s+\d|[<>]=?\s*\d.*\//i;
const QUALITATIVE = /^(negative|positive|non[\s-]?reactive|reactive|trace|nil|absent|present|normal|not detected|detected)$/i;
const DATE = /(\d{1,2})[\/.-](\d{1,2})[\/.-](\d{4})/;
const HEADER_WORDS = /^(test|investigation|parameter|result|observed|value|unit|units|flag|method|biological|reference|interval|range)\b/i;

function isoDate(line: string | undefined): string | null {
  const m = line?.match(DATE);
  return m ? `${m[3]}-${m[2].padStart(2, "0")}-${m[1].padStart(2, "0")}` : null;
}

function readRow(cells: string[]): Omit<ExtractedResult, "section" | "page"> | null {
  if (cells.length < 2) return null;
  const [name, ...rest] = cells;
  if (!/[a-z]/i.test(name) || /:\s*\S/.test(name) || HEADER_WORDS.test(name)) return null;
  let value: string | null = null, unit: string | null = null, range: string | null = null, flag: "H" | "L" | null = null;
  for (let cell of rest) {
    const withFlag = cell.match(/^(.*\S)\s+\[?([HL])\]?\*?$/); // "7.90 H" printed in one column
    if (value === null && withFlag) { cell = withFlag[1]; flag = withFlag[2] as "H" | "L"; }
    const p = parseValue(cell);
    if (value === null && (p.numeric !== null || QUALITATIVE.test(cell))) value = cell;
    else if (/^\[?[HL]\]?\*?$/.test(cell)) flag = cell.replace(/[^HL]/g, "") as "H" | "L";
    else if (range === null && value !== null && (RANGE.test(cell) || QUALITATIVE.test(cell))) range = cell;
    else if (unit === null && UNIT.test(cell)) unit = cell;
  }
  return value === null ? null : { name: name.replace(/\s*[:\-–]\s*$/, ""), value, unit, reference_range: range, flag };
}

export function ruleBasedExtract(text: string): ExtractOutput {
  const pages = text.split("\f");
  const lines = text.split("\n");
  const results: ExtractedResult[] = [];
  pages.forEach((pageText, i) => {
    let section: string | null = null;
    for (const raw of pageText.split("\n")) {
      const line = raw.trim();
      if (!line || /sample\s*[—-]\s*not a real report/i.test(line)) continue;
      // "Name : 11.9 g/dL [L]   (Ref: 12.0 - 15.0)" style
      const inline = line.match(/^([A-Za-z][^:]{1,60}?)\s*:\s*([<>]?=?\s*[\d.,]+|[A-Za-z ]+?)\s+(\S+)?\s*(?:\[([HL])\])?\s*\(Ref:\s*(.+?)\)\s*$/);
      if (inline) {
        results.push({ name: inline[1].trim(), value: inline[2].trim(), unit: inline[3] ?? null, reference_range: inline[5], flag: (inline[4] as "H" | "L") ?? null, section, page: i + 1 });
        continue;
      }
      const cells = line.split(/\s{2,}/).map((c) => c.trim()).filter(Boolean);
      const row = readRow(cells);
      if (row) results.push({ ...row, section, page: i + 1 });
      else if (cells.length === 1 && /^[A-Z][A-Z &/()-]{3,60}$/.test(line)) section = line; // an ALL-CAPS heading
    }
  });
  return {
    lab_name: lines.find((l) => l.trim() && !/sample/i.test(l))?.trim().slice(0, 200) ?? null,
    report_date: isoDate(lines.find((l) => /report(ed)?\s*(on|date)/i.test(l))?.split(/report(?:ed)?\s*(?:on|date)/i)[1]),
    collected_date: isoDate(lines.find((l) => /collect(ed|ion)\s*(on|date)/i.test(l))?.split(/collect(?:ed|ion)\s*(?:on|date)/i)[1]),
    results,
  };
}

export const mockProvider: AIProvider = {
  name: "mock",
  async generateJson(req: GenerateRequest): Promise<GenerateResponse> {
    const json = req.task === "extract" ? ruleBasedExtract(req.input) : req.task === "map" ? { slug: "unknown" } : { text: "" };
    return { json, inputTokens: null, outputTokens: null };
  },
};
