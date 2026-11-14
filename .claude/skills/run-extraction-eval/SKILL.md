---
name: run-extraction-eval
description: Run and interpret the Report Tracker extraction eval (field-level accuracy of reading lab PDFs). Use when asked to "run the eval", "check extraction accuracy", "compare models", after changing a prompt in lib/ai/prompts, the pipeline, the dictionary, redaction or PDF text extraction.
---

# Run the extraction eval

## Before you start

- The local database must be running (`npx supabase start`): the eval reads the dictionary from it.
- Real-provider runs count against the Gemini free tier. Do not repeat a run on unchanged code. The script already waits between calls.

## Commands

| Command | Uses | Writes |
|---|---|---|
| `npm run eval -- --mock` | the built-in rule-based reader, no network | `eval/report.md` |
| `npm run eval` | the provider in `.env.local` (needs `AI_API_KEY`) | `eval/report.md` |
| `npm run eval -- --private` | PDFs in `fixtures/private/` | `eval/private/report.md` (gitignored) |

`--private` compares against `<name>.truth.json` beside each PDF when one exists; otherwise it reports row counts, grounding failures and unmapped names only. Never copy private results, values or file names into a commit, issue or doc.

## Reading the report

- Targets: value, unit and test mapping at 95% or better.
- "Rows that failed the grounding check" should be 0 on synthetic fixtures. A non-zero count on a tidy PDF usually means the PDF text extraction split a row.
- "Expected values lost to redaction" must be 0. Anything else is a redaction rule eating results: fix it before anything else.
- "Extra" rows are things returned that are not in the truth file, often a header line read as a result.
- The Differences list names the file and field. It never prints values.

Mock numbers measure the rule-based reader and the deterministic pipeline. They are not evidence about a real model. Say which provider produced any number you quote.

## After the run

1. Record the numbers, the provider and model, and the date in `PROGRESS.md` under Verification status.
2. If you changed a prompt, copy it to a new version file (`extract.v2.md`), update `PROMPT_VERSIONS` in `lib/ai/aiService.ts`, and keep the old file.
3. For each miss, decide whether it is the PDF text (`npx tsx scripts/dump-pdf.mts <file>` shows what the extractor sees), the model, the dictionary (use the add-lab-test skill), or the truth file.
