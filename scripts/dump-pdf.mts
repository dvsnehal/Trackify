// Debug helper: npx tsx scripts/dump-pdf.mts <file.pdf>  -> prints the text the extractor sees.
import { readFileSync } from "node:fs";
import { readPdf } from "../lib/pdf/extract";

const r = await readPdf(new Uint8Array(readFileSync(process.argv[2])));
if (!r.ok) console.log("problem:", r.problem);
else console.log(`pages=${r.pdf.pageCount} scanned=${r.pdf.scanned}\n` + r.pdf.pages.join("\n----- page break -----\n"));
