# Extraction eval

- Run: 2026-11-14 04:05 UTC
- Provider: mock (rule-based offline reader, rules-v1)
- Fixtures: fixtures/synthetic (13 PDFs, 12 read as text reports)
- The mock provider is a small rule-based reader, not an AI model. These numbers measure that reader plus the deterministic pipeline (dictionary mapping, parsing, grounding) on tidy synthetic layouts. They say nothing about how a real model performs, or about real lab PDFs.

## Field-level accuracy (exact match, over 120 expected results)

| Field | Correct | Accuracy | Target |
|---|---|---|---|
| Result found (by printed name) | 115/120 | 95.8% | |
| Value | 115/120 | 95.8% | ≥ 95% |
| Unit | 115/120 | 95.8% | ≥ 95% |
| Test mapping | 115/120 | 95.8% | ≥ 95% |
| Reference range text | 115/120 | 95.8% | |
| Lab flag | 115/120 | 95.8% | |
| Report + collection dates | 12/12 reports | 100.0% | |
| Lab name | 12/12 reports | 100.0% | |

## Pipeline

- Rows that failed the grounding check: 0
- Rows returned that are not in the truth file (extra): 5
- Rows left unmapped: 3
- Names resolved by the dictionary: 117
- AI calls made: 0 extraction, 0 name-mapping
- Expected values lost to redaction: 0

## Per fixture

| File | Found | Value | Unit | Mapping | Range | Flag | Ungrounded | Extra |
|---|---|---|---|---|---|---|---|---|
| S01.pdf | 6/6 | 6/6 | 6/6 | 6/6 | 6/6 | 6/6 | 0 | 0 |
| S02.pdf | 6/6 | 6/6 | 6/6 | 6/6 | 6/6 | 6/6 | 0 | 0 |
| S03.pdf | 7/7 | 7/7 | 7/7 | 7/7 | 7/7 | 7/7 | 0 | 0 |
| S04.pdf | 7/7 | 7/7 | 7/7 | 7/7 | 7/7 | 7/7 | 0 | 0 |
| S05.pdf | 9/9 | 9/9 | 9/9 | 9/9 | 9/9 | 9/9 | 0 | 0 |
| S06.pdf | 13/15 | 13/15 | 13/15 | 13/15 | 13/15 | 13/15 | 0 | 2 |
| S07.pdf | 37/37 | 37/37 | 37/37 | 37/37 | 37/37 | 37/37 | 0 | 0 |
| S08.pdf | 5/5 | 5/5 | 5/5 | 5/5 | 5/5 | 5/5 | 0 | 0 |
| S09.pdf | 7/7 | 7/7 | 7/7 | 7/7 | 7/7 | 7/7 | 0 | 0 |
| S10.pdf | 8/8 | 8/8 | 8/8 | 8/8 | 8/8 | 8/8 | 0 | 0 |
| S11.pdf | 5/5 | 5/5 | 5/5 | 5/5 | 5/5 | 5/5 | 0 | 0 |
| S12.pdf | 5/8 | 5/8 | 5/8 | 5/8 | 5/8 | 5/8 | 0 | 3 |
| S13.pdf | detected as scanned: correct, skipped | | | | | | |

## Differences

- S06.pdf: missed "Total Leucocyte Count (TLC)"
- S06.pdf: missed "Packed Cell Volume (PCV)"
- S12.pdf: missed "Haemoglobin (Hb)"
- S12.pdf: missed "Total Cholesterol"
- S12.pdf: missed "VLDL Cholesterol"
