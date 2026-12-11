---
name: add-lab-test
description: Add a laboratory test to the Report Tracker dictionary (canonical test, aliases, cited unit conversions, tests). Use when asked to "add a test", "support <test name>", "add an alias", or when the eval or a user reports an unmapped test name.
---

# Add a lab test to the dictionary

The dictionary lives in SQL migrations. Never edit an existing migration: add a new one.

## Rules (from BUILD_PROMPT §1.6, §5, §8.4)

- The description says what is measured in 25 words or fewer. It never says what a value means, and never mentions a condition, a cause, or a "normal" level.
- No reference ranges, ever. Ranges come only from the user's own report.
- A unit conversion needs a citation you have actually read. If you cannot verify a factor, do not add it: add a line to `docs/OPEN_QUESTIONS.md` instead. Results in that unit are then kept as printed and flagged.
- `loinc_code` stays null unless verified.

## Steps

1. Check it is not already there:
   `grep -n "<name or abbreviation>" supabase/migrations/*_dictionary.sql`
2. Create `supabase/migrations/<UTC timestamp>_add_<slug>.sql` containing:
   - one `insert into public.test_definitions (slug, canonical_name, short_name, category, canonical_unit, value_type, plain_description)`. The canonical unit is the one Indian labs usually print. Use `null` for ratios and qualitative tests.
   - aliases, already normalised (lower-case, punctuation to spaces, single spaces), with `source = 'seed', verified = true, confidence = 1`. Look up the test id by slug. Include the normalised canonical and short names. End with `on conflict (alias_normalized) do update set test_id = excluded.test_id, source = 'seed', confidence = 1, verified = true where public.test_aliases.verified = false`: the AI cache may already hold the name as "not recognised".
   - if results were already saved under the printed name, add a repair migration like `20261212000200_remap_abs_counts.sql`.
   - unit conversions into the canonical unit: `canonical = raw * factor + "offset"`, `from_unit` in the form produced by `normalizeUnit` in `lib/normalize/units.ts`, and a `source_citation` naming the source and the row used.
3. Ambiguity check. Do not add an alias that could mean a different test in another sample type (urine, CSF, fluid) or another panel. `lib/reports/pipeline.ts` refuses blood aliases under urine-type headings; a urine test's slug must start with `urine_`.
4. If the unit is written in a new way, add a case to `normalizeUnit` and to the `normalizeUnit` table in `lib/normalize/normalize.test.ts`.
5. Add one unit test per new conversion factor (`lib/normalize/normalize.test.ts`, `toCanonical`).
6. Apply and verify:
   ```
   npx supabase migration up
   npm run db:types
   npm test
   npm run test:rls
   npm run eval -- --mock
   ```
7. Add the test to a synthetic fixture in `scripts/generate-fixtures.mjs` if no fixture covers it, regenerate (`node scripts/generate-fixtures.mjs`), and re-run the eval.
8. Note the addition, and anything left unverified, in `docs/OPEN_QUESTIONS.md`.
