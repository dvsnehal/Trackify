import { createHash } from "node:crypto";
import { extractTextItems, getDocumentProxy } from "unpdf";

export const EXTRACTOR_VERSION = "unpdf-lines-v1";
export const MAX_BYTES = 10 * 1024 * 1024;
export const MAX_PAGES = 30;

export type FileProblem = "not_pdf" | "too_large" | "too_many_pages" | "encrypted" | "unreadable";

export type ExtractedPdf = {
  sha256: string;
  pageCount: number;
  pages: string[]; // page-aware text: one string per page, one line per row, columns split by 2+ spaces
  scanned: boolean; // almost no text: an image-only PDF (not supported in v1)
};

export function sha256Hex(bytes: Uint8Array): string {
  return createHash("sha256").update(bytes).digest("hex");
}

// Cheap checks that need no parsing (§4.3 step 2). Run before anything else touches the file.
export function quickCheck(bytes: Uint8Array): FileProblem | null {
  if (bytes.length > MAX_BYTES) return "too_large";
  const head = Buffer.from(bytes.subarray(0, 5)).toString("latin1");
  if (head !== "%PDF-") return "not_pdf";
  return null;
}

type Item = { str: string; x: number; y: number; width: number; fontSize: number };

// Rebuild rows from positioned text: items on the same baseline form a line, and a wide
// horizontal gap becomes a double space so table columns stay distinguishable (layout hint).
function toLines(items: Item[]): string {
  const rows: Item[][] = [];
  for (const it of [...items].filter((i) => i.str.trim()).sort((a, b) => b.y - a.y || a.x - b.x)) {
    // same baseline AND similar size: a large diagonal watermark must not be spliced into a result row
    const row = rows.find((r) => Math.abs(r[0].y - it.y) <= Math.max(2, it.fontSize * 0.35) && Math.max(r[0].fontSize, it.fontSize) / Math.min(r[0].fontSize, it.fontSize) < 1.5);
    if (row) row.push(it);
    else rows.push([it]);
  }
  return rows
    .map((row) => {
      row.sort((a, b) => a.x - b.x);
      let line = "";
      let end = 0;
      for (const it of row) {
        const gap = it.x - end;
        if (line) line += gap > it.fontSize * 0.5 ? "   " : gap > it.fontSize * 0.15 ? " " : "";
        line += it.str.trim();
        end = it.x + it.width;
      }
      return line;
    })
    .join("\n");
}

export async function readPdf(bytes: Uint8Array): Promise<{ ok: true; pdf: ExtractedPdf } | { ok: false; problem: FileProblem }> {
  const quick = quickCheck(bytes);
  if (quick) return { ok: false, problem: quick };
  const sha256 = sha256Hex(bytes);
  let doc;
  try {
    // pdf.js takes ownership of the buffer it is given, so hand it a copy
    doc = await getDocumentProxy(new Uint8Array(bytes));
  } catch (e) {
    const name = (e as { name?: string })?.name;
    return { ok: false, problem: name === "PasswordException" ? "encrypted" : "unreadable" };
  }
  if (doc.numPages > MAX_PAGES) return { ok: false, problem: "too_many_pages" };
  let pages: string[];
  try {
    const { items } = await extractTextItems(doc);
    pages = items.map((page) => toLines(page as Item[]));
  } catch {
    return { ok: false, problem: "unreadable" };
  }
  const chars = pages.join("").replace(/\s/g, "").length;
  return { ok: true, pdf: { sha256, pageCount: doc.numPages, pages, scanned: chars < 60 * doc.numPages } };
}

// Lines repeated on most pages are letterheads and footers: keep the first copy only, so the AI
// is not sent the same header thirty times. The stored raw text keeps everything (for grounding).
export function dropRepeatedLines(pages: string[]): string[] {
  if (pages.length < 2) return pages;
  const counts = new Map<string, number>();
  for (const page of pages) for (const line of new Set(page.split("\n"))) counts.set(line, (counts.get(line) ?? 0) + 1);
  const seen = new Set<string>();
  return pages.map((page) =>
    page.split("\n").filter((line) => {
      if ((counts.get(line) ?? 0) <= pages.length / 2) return true;
      if (seen.has(line)) return false;
      seen.add(line);
      return true;
    }).join("\n"),
  );
}

export const PAGE_BREAK = "\n\f\n";
export function joinPages(pages: string[]): string {
  return pages.join(PAGE_BREAK);
}
export function splitPages(text: string): string[] {
  return text.split(PAGE_BREAK);
}
