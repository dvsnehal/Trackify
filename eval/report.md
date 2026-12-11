# Extraction eval

- Run: 2026-12-11 10:01 UTC
- Provider: gemini / gemini-3.5-flash-lite
- Fixtures: fixtures/synthetic (13 PDFs, 9 read as text reports)

## Field-level accuracy (exact match, over 70 expected results)

| Field | Correct | Accuracy | Target |
|---|---|---|---|
| Result found (by printed name) | 70/70 | 100.0% | |
| Value | 70/70 | 100.0% | ≥ 95% |
| Unit | 70/70 | 100.0% | ≥ 95% |
| Test mapping | 70/70 | 100.0% | ≥ 95% |
| Reference range text | 70/70 | 100.0% | |
| Lab flag | 70/70 | 100.0% | |
| Report + collection dates | 9/9 reports | 100.0% | |
| Lab name | 9/9 reports | 100.0% | |

## Pipeline

- Rows that failed the grounding check: 0
- Rows returned that are not in the truth file (extra): 0
- Rows left unmapped: 2
- Names resolved by the dictionary: 68
- AI calls made: 12 extraction, 2 name-mapping
- Expected values lost to redaction: 0

## Per fixture

| File | Found | Value | Unit | Mapping | Range | Flag | Ungrounded | Extra |
|---|---|---|---|---|---|---|---|---|
| S01.pdf | extraction failed | | | | | | |
| S02.pdf | 6/6 | 6/6 | 6/6 | 6/6 | 6/6 | 6/6 | 0 | 0 |
| S03.pdf | 7/7 | 7/7 | 7/7 | 7/7 | 7/7 | 7/7 | 0 | 0 |
| S04.pdf | extraction failed | | | | | | |
| S05.pdf | 9/9 | 9/9 | 9/9 | 9/9 | 9/9 | 9/9 | 0 | 0 |
| S06.pdf | 15/15 | 15/15 | 15/15 | 15/15 | 15/15 | 15/15 | 0 | 0 |
| S07.pdf | extraction failed | | | | | | |
| S08.pdf | 5/5 | 5/5 | 5/5 | 5/5 | 5/5 | 5/5 | 0 | 0 |
| S09.pdf | 7/7 | 7/7 | 7/7 | 7/7 | 7/7 | 7/7 | 0 | 0 |
| S10.pdf | 8/8 | 8/8 | 8/8 | 8/8 | 8/8 | 8/8 | 0 | 0 |
| S11.pdf | 5/5 | 5/5 | 5/5 | 5/5 | 5/5 | 5/5 | 0 | 0 |
| S12.pdf | 8/8 | 8/8 | 8/8 | 8/8 | 8/8 | 8/8 | 0 | 0 |
| S13.pdf | detected as scanned: correct, skipped | | | | | | |

## Differences

- S01.pdf: extraction failed (overloaded)
- S04.pdf: extraction failed (overloaded)
- S07.pdf: extraction failed (overloaded)
