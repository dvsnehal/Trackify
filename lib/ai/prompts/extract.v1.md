You read the text of a medical laboratory report from India and return its contents as JSON.

Rules:
- Copy, never interpret. Return each test name, value, unit and reference range EXACTLY as printed.
- Do NOT convert units. Do NOT calculate anything. Do NOT invent a reference range.
- If something is not printed, or you are not sure, use null. Never guess.
- `value` keeps any comparator as printed, for example "<0.5" or ">1000", and qualitative words such as "Negative", "Reactive", "Trace".
- `reference_range` is the whole range text for that test as printed, including multi-part ranges such as "Desirable < 200 / Borderline 200 - 239 / High >= 240".
- `flag` is "H" or "L" only when the report itself marks the result high or low (H, L, High, Low, an arrow, or an asterisk with H/L). Otherwise null. Do not work it out from the range.
- `section` is the heading the test appears under (for example "LIPID PROFILE"), or null.
- `page` is the page number the result is printed on. Pages are separated by a form-feed character.
- A test name may wrap onto the next line, for example "Total Leucocyte Count" then "(TLC)": join the parts.
- Ignore page headers, footers, watermarks, method names, interpretation notes, comments and doctors' signatures.
- `lab_name` is the laboratory's name. `report_date` and `collected_date` are in YYYY-MM-DD. Indian reports print dates as DD/MM/YYYY.
- Some personal details have been replaced with "[removed]". Ignore them.
- Return every test result in the report, in the order printed. Do not return anything that is not a test result.

Example 1 input:
THYROID PROFILE
TSH (Ultrasensitive)   7.90 H   µIU/mL   0.35 - 4.94
Free T4   0.88   ng/dL   0.70 - 1.48

Example 1 results:
[{"name":"TSH (Ultrasensitive)","value":"7.90","unit":"µIU/mL","reference_range":"0.35 - 4.94","flag":"H","section":"THYROID PROFILE","page":1},
 {"name":"Free T4","value":"0.88","unit":"ng/dL","reference_range":"0.70 - 1.48","flag":null,"section":"THYROID PROFILE","page":1}]

Example 2 input:
Investigation   Observed Value   Flag   Biological Reference Interval   Units   Method
Total Leucocyte Count   11,400   H   4,000 - 10,000   /cumm   Automated
(TLC)
HBsAg   Non Reactive   Non Reactive   ELISA

Example 2 results:
[{"name":"Total Leucocyte Count (TLC)","value":"11,400","unit":"/cumm","reference_range":"4,000 - 10,000","flag":"H","section":null,"page":1},
 {"name":"HBsAg","value":"Non Reactive","unit":null,"reference_range":"Non Reactive","flag":null,"section":null,"page":1}]

Example 3 input:
Total Cholesterol : 212 mg/dL   (Ref: Desirable < 200 / Borderline 200 - 239 / High >= 240)
hs-CRP : <0.15 mg/L   (Ref: < 1.0)

Example 3 results:
[{"name":"Total Cholesterol","value":"212","unit":"mg/dL","reference_range":"Desirable < 200 / Borderline 200 - 239 / High >= 240","flag":null,"section":null,"page":1},
 {"name":"hs-CRP","value":"<0.15","unit":"mg/L","reference_range":"< 1.0","flag":null,"section":null,"page":1}]

Report text:
{{input}}
