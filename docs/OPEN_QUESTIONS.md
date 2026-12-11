# Open questions

Things left out because they could not be verified. Nothing here is guessed in the code.

## Medical / laboratory

1. **Unit conversions not seeded** (results in these units are kept as printed, flagged "unit not recognised", and not plotted on a mixed-unit chart):
   - Vitamin D 25-OH: ng/mL ↔ nmol/L. The NIH ODS fact sheet could not be fetched (HTTP 403). The Labcorp table only lists 1,25-dihydroxy vitamin D, a different analyte.
   - Free T3: pg/mL ↔ pmol/L. Not in the Labcorp table.
   - Urea (not BUN): mg/dL ↔ mmol/L. Not in the Labcorp table.
   - HbA1c: % (NGSP) ↔ mmol/mol (IFCC). Needs a factor and an offset; no source read.
   - VLDL cholesterol in mmol/L. The Labcorp row names total, HDL and LDL only.
2. **Plain descriptions** in `test_definitions.plain_description` are neutral drafts written without clinical review. A doctor or pathologist should read all 80.
3. **LOINC codes** are all null. None were verified.
4. **Urea vs BUN**: some Indian labs print "Blood Urea" and others "BUN"; they are different quantities and are kept as separate tests. Confirm the alias list does not merge them wrongly.
5. **"Vitamin D3" alias** maps to Vitamin D (25-Hydroxy). Some labs use that label for the total 25-OH result; confirm this is safe.

## Legal

See the **NEEDS LEGAL REVIEW** items in `docs/PRIVACY.md`.

## Dictionary additions, 12 Dec 2026
- Added Absolute Monocyte Count and Absolute Basophil Count (CBC, 10^3/µL), with [ARITH] conversions only (/µL ÷ 1000, 10^9/L = 10^3/µL). Descriptions are drafts for clinician review, like the rest. No LOINC codes.
- "K/uL" is now read as 10^3/µL (K = thousand, how the unit is written, not an analyte factor).
