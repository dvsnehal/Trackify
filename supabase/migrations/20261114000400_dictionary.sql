-- Master test dictionary: definitions, aliases, cited unit conversions.
-- Rules (BUILD_PROMPT §1.6, §8.4): descriptions are short, neutral and say what is measured, never
-- what a value means. No reference ranges here, ever. A conversion factor without a citation is
-- not seeded (see docs/OPEN_QUESTIONS.md). Descriptions are drafts pending clinician review.

-- Mirrors lib/normalize/alias.ts: lower-case, punctuation to spaces, collapse whitespace, trim.
create function public.normalize_alias(p text) returns text
language sql immutable set search_path = '' as $$
  select trim(regexp_replace(regexp_replace(lower(p), '[^a-z0-9]+', ' ', 'g'), '\s+', ' ', 'g'))
$$;
grant execute on function public.normalize_alias to authenticated;

insert into public.test_definitions (slug, canonical_name, short_name, category, canonical_unit, value_type, plain_description) values
-- CBC
('haemoglobin', 'Haemoglobin', 'Hb', 'CBC', 'g/dL', 'numeric', 'The protein in red blood cells that carries oxygen.'),
('rbc_count', 'Red Blood Cell Count', 'RBC', 'CBC', '10^6/µL', 'numeric', 'The number of red blood cells in a volume of blood.'),
('wbc_count', 'White Blood Cell Count', 'WBC', 'CBC', '10^3/µL', 'numeric', 'The number of white blood cells in a volume of blood.'),
('platelet_count', 'Platelet Count', 'Platelets', 'CBC', '10^3/µL', 'numeric', 'The number of platelets, the cell fragments involved in clotting, in a volume of blood.'),
('pcv', 'Packed Cell Volume (Haematocrit)', 'PCV', 'CBC', '%', 'numeric', 'The share of blood volume made up of red blood cells.'),
('mcv', 'Mean Corpuscular Volume', 'MCV', 'CBC', 'fL', 'numeric', 'The average size of red blood cells.'),
('mch', 'Mean Corpuscular Haemoglobin', 'MCH', 'CBC', 'pg', 'numeric', 'The average amount of haemoglobin in one red blood cell.'),
('mchc', 'Mean Corpuscular Haemoglobin Concentration', 'MCHC', 'CBC', 'g/dL', 'numeric', 'The average concentration of haemoglobin inside red blood cells.'),
('rdw_cv', 'Red Cell Distribution Width', 'RDW', 'CBC', '%', 'numeric', 'How much red blood cells vary in size.'),
('mpv', 'Mean Platelet Volume', 'MPV', 'CBC', 'fL', 'numeric', 'The average size of platelets.'),
('neutrophils', 'Neutrophils', 'Neutrophils', 'CBC', '%', 'numeric', 'The share of white blood cells that are neutrophils.'),
('lymphocytes', 'Lymphocytes', 'Lymphocytes', 'CBC', '%', 'numeric', 'The share of white blood cells that are lymphocytes.'),
('monocytes', 'Monocytes', 'Monocytes', 'CBC', '%', 'numeric', 'The share of white blood cells that are monocytes.'),
('eosinophils', 'Eosinophils', 'Eosinophils', 'CBC', '%', 'numeric', 'The share of white blood cells that are eosinophils.'),
('basophils', 'Basophils', 'Basophils', 'CBC', '%', 'numeric', 'The share of white blood cells that are basophils.'),
('abs_neutrophils', 'Absolute Neutrophil Count', 'ANC', 'CBC', '10^3/µL', 'numeric', 'The number of neutrophils in a volume of blood.'),
('abs_lymphocytes', 'Absolute Lymphocyte Count', 'ALC', 'CBC', '10^3/µL', 'numeric', 'The number of lymphocytes in a volume of blood.'),
('abs_eosinophils', 'Absolute Eosinophil Count', 'AEC', 'CBC', '10^3/µL', 'numeric', 'The number of eosinophils in a volume of blood.'),
('esr', 'Erythrocyte Sedimentation Rate', 'ESR', 'CBC', 'mm/hr', 'numeric', 'How quickly red blood cells settle in a tube over one hour.'),
-- Lipids
('total_cholesterol', 'Total Cholesterol', 'Cholesterol', 'Lipids', 'mg/dL', 'numeric', 'The total amount of cholesterol in the blood.'),
('hdl_cholesterol', 'HDL Cholesterol', 'HDL', 'Lipids', 'mg/dL', 'numeric', 'Cholesterol carried by high-density lipoproteins.'),
('ldl_cholesterol', 'LDL Cholesterol', 'LDL', 'Lipids', 'mg/dL', 'numeric', 'Cholesterol carried by low-density lipoproteins.'),
('vldl_cholesterol', 'VLDL Cholesterol', 'VLDL', 'Lipids', 'mg/dL', 'numeric', 'Cholesterol carried by very-low-density lipoproteins.'),
('triglycerides', 'Triglycerides', 'Triglycerides', 'Lipids', 'mg/dL', 'numeric', 'A type of fat carried in the blood.'),
('non_hdl_cholesterol', 'Non-HDL Cholesterol', 'Non-HDL', 'Lipids', 'mg/dL', 'numeric', 'Total cholesterol minus HDL cholesterol.'),
('tc_hdl_ratio', 'Total Cholesterol / HDL Ratio', 'TC/HDL', 'Lipids', null, 'numeric', 'Total cholesterol divided by HDL cholesterol.'),
('ldl_hdl_ratio', 'LDL / HDL Ratio', 'LDL/HDL', 'Lipids', null, 'numeric', 'LDL cholesterol divided by HDL cholesterol.'),
-- Diabetes
('hba1c', 'HbA1c (Glycated Haemoglobin)', 'HbA1c', 'Diabetes', '%', 'numeric', 'The share of haemoglobin that has glucose attached, reflecting roughly the past three months.'),
('fasting_glucose', 'Fasting Blood Glucose', 'FBS', 'Diabetes', 'mg/dL', 'numeric', 'The amount of glucose in the blood after fasting.'),
('pp_glucose', 'Post-Prandial Blood Glucose', 'PPBS', 'Diabetes', 'mg/dL', 'numeric', 'The amount of glucose in the blood after a meal.'),
('random_glucose', 'Random Blood Glucose', 'RBS', 'Diabetes', 'mg/dL', 'numeric', 'The amount of glucose in the blood at any time of day.'),
('estimated_avg_glucose', 'Estimated Average Glucose', 'eAG', 'Diabetes', 'mg/dL', 'numeric', 'An average glucose figure calculated by the lab from HbA1c.'),
-- Thyroid
('tsh', 'TSH (Thyroid Stimulating Hormone)', 'TSH', 'Thyroid', 'µIU/mL', 'numeric', 'A hormone from the pituitary gland that signals the thyroid.'),
('t3_total', 'T3, Total (Triiodothyronine)', 'T3', 'Thyroid', 'ng/dL', 'numeric', 'The total amount of the thyroid hormone T3 in the blood.'),
('t4_total', 'T4, Total (Thyroxine)', 'T4', 'Thyroid', 'µg/dL', 'numeric', 'The total amount of the thyroid hormone T4 in the blood.'),
('ft3', 'Free T3', 'FT3', 'Thyroid', 'pg/mL', 'numeric', 'The amount of T3 thyroid hormone not bound to proteins.'),
('ft4', 'Free T4', 'FT4', 'Thyroid', 'ng/dL', 'numeric', 'The amount of T4 thyroid hormone not bound to proteins.'),
-- Vitamins
('vitamin_d_25oh', 'Vitamin D (25-Hydroxy)', 'Vitamin D', 'Vitamins', 'ng/mL', 'numeric', 'The main form of vitamin D measured in the blood.'),
('vitamin_b12', 'Vitamin B12', 'B12', 'Vitamins', 'pg/mL', 'numeric', 'The amount of vitamin B12 in the blood.'),
('folate', 'Folate (Folic Acid)', 'Folate', 'Vitamins', 'ng/mL', 'numeric', 'The amount of folate, a B vitamin, in the blood.'),
-- Iron
('serum_iron', 'Serum Iron', 'Iron', 'Iron', 'µg/dL', 'numeric', 'The amount of iron in the liquid part of the blood.'),
('tibc', 'Total Iron Binding Capacity', 'TIBC', 'Iron', 'µg/dL', 'numeric', 'How much iron the blood is able to carry.'),
('uibc', 'Unsaturated Iron Binding Capacity', 'UIBC', 'Iron', 'µg/dL', 'numeric', 'The iron-carrying capacity of the blood that is not in use.'),
('transferrin_saturation', 'Transferrin Saturation', 'TSAT', 'Iron', '%', 'numeric', 'The share of the blood''s iron-carrying protein that is carrying iron.'),
('ferritin', 'Ferritin', 'Ferritin', 'Iron', 'ng/mL', 'numeric', 'A protein that stores iron.'),
-- Kidney
('creatinine', 'Creatinine', 'Creatinine', 'Kidney', 'mg/dL', 'numeric', 'A waste product from muscles that the kidneys filter out.'),
('urea', 'Urea', 'Urea', 'Kidney', 'mg/dL', 'numeric', 'A waste product from protein breakdown that the kidneys filter out.'),
('bun', 'Blood Urea Nitrogen', 'BUN', 'Kidney', 'mg/dL', 'numeric', 'The nitrogen part of urea in the blood.'),
('uric_acid', 'Uric Acid', 'Uric Acid', 'Kidney', 'mg/dL', 'numeric', 'A waste product from the breakdown of purines.'),
('egfr', 'eGFR (Estimated Glomerular Filtration Rate)', 'eGFR', 'Kidney', 'mL/min/1.73m²', 'numeric', 'An estimate, calculated by the lab, of how much blood the kidneys filter each minute.'),
('bun_creatinine_ratio', 'BUN / Creatinine Ratio', 'BUN/Creat', 'Kidney', null, 'numeric', 'Blood urea nitrogen divided by creatinine.'),
-- Liver
('sgot_ast', 'SGOT (AST)', 'SGOT', 'Liver', 'U/L', 'numeric', 'An enzyme found in the liver and other tissues.'),
('sgpt_alt', 'SGPT (ALT)', 'SGPT', 'Liver', 'U/L', 'numeric', 'An enzyme found mainly in the liver.'),
('alp', 'Alkaline Phosphatase', 'ALP', 'Liver', 'U/L', 'numeric', 'An enzyme found in the liver, bones and other tissues.'),
('ggt', 'Gamma GT (GGT)', 'GGT', 'Liver', 'U/L', 'numeric', 'An enzyme found mainly in the liver and bile ducts.'),
('ldh', 'Lactate Dehydrogenase', 'LDH', 'Liver', 'U/L', 'numeric', 'An enzyme found in many body tissues.'),
('bilirubin_total', 'Bilirubin, Total', 'Bilirubin', 'Liver', 'mg/dL', 'numeric', 'A yellow pigment formed when red blood cells are broken down.'),
('bilirubin_direct', 'Bilirubin, Direct', 'Direct Bilirubin', 'Liver', 'mg/dL', 'numeric', 'The part of bilirubin that the liver has processed.'),
('bilirubin_indirect', 'Bilirubin, Indirect', 'Indirect Bilirubin', 'Liver', 'mg/dL', 'numeric', 'The part of bilirubin that the liver has not yet processed.'),
('total_protein', 'Total Protein', 'Protein', 'Liver', 'g/dL', 'numeric', 'The total amount of protein in the liquid part of the blood.'),
('albumin', 'Albumin', 'Albumin', 'Liver', 'g/dL', 'numeric', 'The main protein in the liquid part of the blood, made by the liver.'),
('globulin', 'Globulin', 'Globulin', 'Liver', 'g/dL', 'numeric', 'A group of blood proteins, calculated as total protein minus albumin.'),
('ag_ratio', 'Albumin / Globulin Ratio', 'A/G Ratio', 'Liver', null, 'numeric', 'Albumin divided by globulin.'),
-- Electrolytes and minerals
('sodium', 'Sodium', 'Sodium', 'Electrolytes', 'mmol/L', 'numeric', 'The amount of sodium in the blood.'),
('potassium', 'Potassium', 'Potassium', 'Electrolytes', 'mmol/L', 'numeric', 'The amount of potassium in the blood.'),
('chloride', 'Chloride', 'Chloride', 'Electrolytes', 'mmol/L', 'numeric', 'The amount of chloride in the blood.'),
('bicarbonate', 'Bicarbonate', 'Bicarbonate', 'Electrolytes', 'mmol/L', 'numeric', 'The amount of bicarbonate in the blood.'),
('calcium', 'Calcium', 'Calcium', 'Minerals', 'mg/dL', 'numeric', 'The total amount of calcium in the blood.'),
('phosphorus', 'Phosphorus', 'Phosphorus', 'Minerals', 'mg/dL', 'numeric', 'The amount of phosphorus in the blood.'),
('magnesium', 'Magnesium', 'Magnesium', 'Minerals', 'mg/dL', 'numeric', 'The amount of magnesium in the blood.'),
-- Other
('crp', 'C-Reactive Protein', 'CRP', 'Other', 'mg/L', 'numeric', 'A protein made by the liver.'),
('hs_crp', 'High-Sensitivity C-Reactive Protein', 'hs-CRP', 'Other', 'mg/L', 'numeric', 'C-reactive protein measured with a more sensitive method.'),
('psa_total', 'PSA, Total (Prostate Specific Antigen)', 'PSA', 'Other', 'ng/mL', 'numeric', 'A protein made by the prostate gland.'),
-- Urine and qualitative
('urine_ph', 'Urine pH', 'Urine pH', 'Urine', null, 'numeric', 'How acidic or alkaline the urine sample is.'),
('urine_specific_gravity', 'Urine Specific Gravity', 'Urine SG', 'Urine', null, 'numeric', 'How concentrated the urine sample is.'),
('urine_glucose', 'Urine Glucose', 'Urine Glucose', 'Urine', null, 'qualitative', 'Whether glucose was found in the urine sample.'),
('urine_protein', 'Urine Protein', 'Urine Protein', 'Urine', null, 'qualitative', 'Whether protein was found in the urine sample.'),
('urine_ketones', 'Urine Ketones', 'Urine Ketones', 'Urine', null, 'qualitative', 'Whether ketones were found in the urine sample.'),
('hbsag', 'HBsAg (Hepatitis B Surface Antigen)', 'HBsAg', 'Other', null, 'qualitative', 'A screening test that looks for a hepatitis B virus protein.');

-- Aliases (already normalised). Canonical and short names are added automatically below.
insert into public.test_aliases (alias_normalized, test_id, source, confidence, verified)
select v.alias, d.id, 'seed', 1, true
from (values
  ('hemoglobin', 'haemoglobin'), ('hgb', 'haemoglobin'), ('hemoglobin hb', 'haemoglobin'), ('haemoglobin hb', 'haemoglobin'),
  ('rbc count', 'rbc_count'), ('total rbc count', 'rbc_count'), ('total rbc', 'rbc_count'), ('red blood cells', 'rbc_count'), ('erythrocyte count', 'rbc_count'), ('rbc', 'rbc_count'),
  ('wbc count', 'wbc_count'), ('total wbc count', 'wbc_count'), ('total leucocyte count', 'wbc_count'), ('total leukocyte count', 'wbc_count'), ('tlc', 'wbc_count'), ('total leucocyte count tlc', 'wbc_count'), ('total wbc', 'wbc_count'), ('wbc', 'wbc_count'),
  ('platelets', 'platelet_count'), ('platelet', 'platelet_count'), ('plt', 'platelet_count'), ('platelet count plt', 'platelet_count'),
  ('pcv', 'pcv'), ('hematocrit', 'pcv'), ('haematocrit', 'pcv'), ('hct', 'pcv'), ('packed cell volume', 'pcv'), ('packed cell volume pcv', 'pcv'), ('hematocrit pcv', 'pcv'),
  ('mean corpuscular volume mcv', 'mcv'), ('mean corpuscular hemoglobin', 'mch'), ('mean corpuscular hemoglobin concentration', 'mchc'),
  ('rdw cv', 'rdw_cv'), ('red cell distribution width rdw', 'rdw_cv'), ('rdw', 'rdw_cv'),
  ('neutrophil', 'neutrophils'), ('polymorphs', 'neutrophils'), ('segmented neutrophils', 'neutrophils'),
  ('lymphocyte', 'lymphocytes'), ('monocyte', 'monocytes'), ('eosinophil', 'eosinophils'), ('basophil', 'basophils'),
  ('absolute neutrophils', 'abs_neutrophils'), ('neutrophils absolute', 'abs_neutrophils'),
  ('absolute lymphocytes', 'abs_lymphocytes'), ('lymphocytes absolute', 'abs_lymphocytes'),
  ('absolute eosinophils', 'abs_eosinophils'), ('eosinophils absolute', 'abs_eosinophils'),
  ('esr westergren', 'esr'), ('e s r', 'esr'),
  ('cholesterol total', 'total_cholesterol'), ('serum cholesterol', 'total_cholesterol'), ('s cholesterol', 'total_cholesterol'), ('cholesterol', 'total_cholesterol'),
  ('hdl', 'hdl_cholesterol'), ('cholesterol hdl', 'hdl_cholesterol'), ('hdl cholesterol direct', 'hdl_cholesterol'), ('hdl c', 'hdl_cholesterol'),
  ('ldl', 'ldl_cholesterol'), ('cholesterol ldl', 'ldl_cholesterol'), ('ldl cholesterol direct', 'ldl_cholesterol'), ('ldl cholesterol calculated', 'ldl_cholesterol'), ('ldl c', 'ldl_cholesterol'),
  ('vldl', 'vldl_cholesterol'), ('cholesterol vldl', 'vldl_cholesterol'), ('vldl c', 'vldl_cholesterol'),
  ('triglyceride', 'triglycerides'), ('serum triglycerides', 'triglycerides'), ('tg', 'triglycerides'),
  ('non hdl', 'non_hdl_cholesterol'), ('cholesterol non hdl', 'non_hdl_cholesterol'),
  ('total cholesterol hdl ratio', 'tc_hdl_ratio'), ('chol hdl ratio', 'tc_hdl_ratio'), ('cholesterol hdl ratio', 'tc_hdl_ratio'), ('tc hdl ratio', 'tc_hdl_ratio'),
  ('ldl hdl ratio', 'ldl_hdl_ratio'),
  ('hba1c', 'hba1c'), ('glycated hemoglobin', 'hba1c'), ('glycosylated hemoglobin', 'hba1c'), ('glycosylated haemoglobin', 'hba1c'), ('glycated haemoglobin', 'hba1c'), ('glycated hemoglobin hba1c', 'hba1c'), ('hb a1c', 'hba1c'), ('a1c', 'hba1c'),
  ('fasting blood sugar', 'fasting_glucose'), ('fbs', 'fasting_glucose'), ('glucose fasting', 'fasting_glucose'), ('fasting plasma glucose', 'fasting_glucose'), ('blood sugar fasting', 'fasting_glucose'), ('fasting glucose', 'fasting_glucose'), ('fasting blood sugar fbs', 'fasting_glucose'), ('fpg', 'fasting_glucose'),
  ('post prandial blood sugar', 'pp_glucose'), ('ppbs', 'pp_glucose'), ('glucose post prandial', 'pp_glucose'), ('glucose pp', 'pp_glucose'), ('blood sugar pp', 'pp_glucose'), ('post prandial glucose', 'pp_glucose'), ('postprandial blood sugar', 'pp_glucose'), ('blood sugar post prandial', 'pp_glucose'),
  ('random blood sugar', 'random_glucose'), ('rbs', 'random_glucose'), ('glucose random', 'random_glucose'), ('blood sugar random', 'random_glucose'),
  ('eag', 'estimated_avg_glucose'), ('mean plasma glucose', 'estimated_avg_glucose'), ('estimated average glucose eag', 'estimated_avg_glucose'),
  ('tsh', 'tsh'), ('thyroid stimulating hormone', 'tsh'), ('thyroid stimulating hormone tsh', 'tsh'), ('tsh ultrasensitive', 'tsh'), ('ultrasensitive tsh', 'tsh'), ('tsh 3rd generation', 'tsh'),
  ('t3', 't3_total'), ('total t3', 't3_total'), ('t3 total', 't3_total'), ('triiodothyronine', 't3_total'), ('triiodothyronine t3', 't3_total'), ('total triiodothyronine t3', 't3_total'),
  ('t4', 't4_total'), ('total t4', 't4_total'), ('t4 total', 't4_total'), ('thyroxine', 't4_total'), ('thyroxine t4', 't4_total'), ('total thyroxine t4', 't4_total'),
  ('ft3', 'ft3'), ('free triiodothyronine', 'ft3'), ('free t3 ft3', 'ft3'), ('t3 free', 'ft3'),
  ('ft4', 'ft4'), ('free thyroxine', 'ft4'), ('free t4 ft4', 'ft4'), ('t4 free', 'ft4'),
  ('vitamin d', 'vitamin_d_25oh'), ('25 oh vitamin d', 'vitamin_d_25oh'), ('vit d total', 'vitamin_d_25oh'), ('vitamin d total', 'vitamin_d_25oh'), ('25 hydroxy vitamin d', 'vitamin_d_25oh'), ('vitamin d 25 oh', 'vitamin_d_25oh'), ('vitamin d3', 'vitamin_d_25oh'), ('25 oh vitamin d total', 'vitamin_d_25oh'), ('vitamin d total 25 hydroxy', 'vitamin_d_25oh'),
  ('b12', 'vitamin_b12'), ('vit b12', 'vitamin_b12'), ('vitamin b 12', 'vitamin_b12'), ('cyanocobalamin', 'vitamin_b12'), ('vitamin b12 cyanocobalamin', 'vitamin_b12'),
  ('folic acid', 'folate'), ('serum folate', 'folate'), ('folate', 'folate'),
  ('iron', 'serum_iron'), ('iron serum', 'serum_iron'), ('s iron', 'serum_iron'),
  ('tibc', 'tibc'), ('total iron binding capacity tibc', 'tibc'), ('uibc', 'uibc'),
  ('transferrin saturation', 'transferrin_saturation'), ('saturation', 'transferrin_saturation'), ('iron saturation', 'transferrin_saturation'), ('transferrin saturation', 'transferrin_saturation'),
  ('serum ferritin', 'ferritin'), ('s ferritin', 'ferritin'),
  ('serum creatinine', 'creatinine'), ('s creatinine', 'creatinine'), ('creatinine serum', 'creatinine'),
  ('blood urea', 'urea'), ('serum urea', 'urea'), ('urea serum', 'urea'),
  ('bun', 'bun'), ('urea nitrogen', 'bun'), ('blood urea nitrogen bun', 'bun'),
  ('serum uric acid', 'uric_acid'), ('s uric acid', 'uric_acid'), ('uric acid serum', 'uric_acid'),
  ('egfr', 'egfr'), ('estimated gfr', 'egfr'), ('gfr estimated', 'egfr'), ('estimated glomerular filtration rate', 'egfr'), ('egfr ckd epi', 'egfr'),
  ('bun creatinine ratio', 'bun_creatinine_ratio'),
  ('sgot', 'sgot_ast'), ('ast', 'sgot_ast'), ('ast sgot', 'sgot_ast'), ('aspartate aminotransferase', 'sgot_ast'), ('aspartate aminotransferase ast sgot', 'sgot_ast'), ('s g o t', 'sgot_ast'),
  ('sgpt', 'sgpt_alt'), ('alt', 'sgpt_alt'), ('alt sgpt', 'sgpt_alt'), ('alanine aminotransferase', 'sgpt_alt'), ('alanine aminotransferase alt sgpt', 'sgpt_alt'), ('s g p t', 'sgpt_alt'),
  ('alp', 'alp'), ('alkaline phosphatase alp', 'alp'), ('serum alkaline phosphatase', 'alp'),
  ('ggt', 'ggt'), ('ggtp', 'ggt'), ('gamma glutamyl transferase', 'ggt'), ('gamma gt', 'ggt'), ('gamma glutamyl transferase ggt', 'ggt'),
  ('ldh', 'ldh'),
  ('total bilirubin', 'bilirubin_total'), ('bilirubin total', 'bilirubin_total'), ('serum bilirubin total', 'bilirubin_total'), ('bilirubin', 'bilirubin_total'),
  ('direct bilirubin', 'bilirubin_direct'), ('bilirubin direct', 'bilirubin_direct'), ('conjugated bilirubin', 'bilirubin_direct'),
  ('indirect bilirubin', 'bilirubin_indirect'), ('bilirubin indirect', 'bilirubin_indirect'), ('unconjugated bilirubin', 'bilirubin_indirect'),
  ('protein total', 'total_protein'), ('total proteins', 'total_protein'), ('serum protein', 'total_protein'), ('serum total protein', 'total_protein'),
  ('serum albumin', 'albumin'), ('s albumin', 'albumin'), ('serum globulin', 'globulin'),
  ('a g ratio', 'ag_ratio'), ('ag ratio', 'ag_ratio'), ('albumin globulin ratio', 'ag_ratio'),
  ('serum sodium', 'sodium'), ('sodium na', 'sodium'), ('na', 'sodium'),
  ('serum potassium', 'potassium'), ('potassium k', 'potassium'),
  ('serum chloride', 'chloride'), ('chloride cl', 'chloride'), ('chlorides', 'chloride'),
  ('bicarbonate hco3', 'bicarbonate'), ('hco3', 'bicarbonate'),
  ('serum calcium', 'calcium'), ('calcium total', 'calcium'), ('total calcium', 'calcium'), ('s calcium', 'calcium'),
  ('serum phosphorus', 'phosphorus'), ('phosphorous', 'phosphorus'), ('inorganic phosphorus', 'phosphorus'),
  ('serum magnesium', 'magnesium'),
  ('crp', 'crp'), ('c reactive protein crp', 'crp'), ('crp quantitative', 'crp'),
  ('hs crp', 'hs_crp'), ('hscrp', 'hs_crp'), ('high sensitivity crp', 'hs_crp'),
  ('psa', 'psa_total'), ('total psa', 'psa_total'), ('psa total', 'psa_total'), ('prostate specific antigen', 'psa_total'),
  ('urine ph', 'urine_ph'), ('urine specific gravity', 'urine_specific_gravity'),
  ('urine sugar', 'urine_glucose'), ('urine albumin', 'urine_protein'), ('urine ketone', 'urine_ketones'), ('urine ketone bodies', 'urine_ketones'),
  ('hbsag', 'hbsag'), ('hepatitis b surface antigen', 'hbsag'), ('australia antigen', 'hbsag')
) as v(alias, slug)
join public.test_definitions d on d.slug = v.slug
on conflict (alias_normalized) do nothing;

insert into public.test_aliases (alias_normalized, test_id, source, confidence, verified)
select public.normalize_alias(n), id, 'seed', 1, true
from public.test_definitions, lateral (values (canonical_name), (short_name)) as names(n)
on conflict (alias_normalized) do nothing;

-- Unit conversions into each test's canonical unit: canonical = raw * factor + "offset".
-- from_unit is the normalised key produced by lib/normalize/units.ts (lower-case, µ -> u, cumm -> ul).
-- Sources:
--   [LC]    Labcorp, "SI Unit Conversion Table", https://www.labcorp.com/resource/si-unit-conversion-table
--           (checked 14 Nov 2026). The table gives conventional -> SI; factors below are its inverse.
--   [ARITH] Pure unit arithmetic, no analyte-specific factor: SI prefixes, 1 dL = 0.1 L,
--           1 cu mm = 1 µL, 1 lakh = 10^5, 1 µIU/mL = 1 mIU/L.
--   [VAL]   For ions with a single charge, 1 mEq/L = 1 mmol/L (definition of the equivalent).
insert into public.unit_conversions (test_id, from_unit, to_unit, factor, source_citation)
select d.id, v.from_unit, d.canonical_unit, v.factor, v.cite
from (values
  ('fasting_glucose', 'mmol/l', 1 / 0.0555, '[LC] glucose mg/dL x 0.0555 = mmol/L'),
  ('pp_glucose', 'mmol/l', 1 / 0.0555, '[LC] glucose mg/dL x 0.0555 = mmol/L'),
  ('random_glucose', 'mmol/l', 1 / 0.0555, '[LC] glucose mg/dL x 0.0555 = mmol/L'),
  ('total_cholesterol', 'mmol/l', 1 / 0.0259, '[LC] cholesterol mg/dL x 0.0259 = mmol/L'),
  ('hdl_cholesterol', 'mmol/l', 1 / 0.0259, '[LC] cholesterol (HDL) mg/dL x 0.0259 = mmol/L'),
  ('ldl_cholesterol', 'mmol/l', 1 / 0.0259, '[LC] cholesterol (LDL) mg/dL x 0.0259 = mmol/L'),
  ('triglycerides', 'mmol/l', 1 / 0.0113, '[LC] triglycerides mg/dL x 0.0113 = mmol/L'),
  ('creatinine', 'umol/l', 1 / 88.4, '[LC] creatinine mg/dL x 88.4 = µmol/L'),
  ('bun', 'mmol/l', 1 / 0.357, '[LC] urea nitrogen mg/dL x 0.357 = mmol/L'),
  ('uric_acid', 'mmol/l', 1 / 0.059, '[LC] uric acid mg/dL x 0.059 = mmol/L'),
  ('uric_acid', 'umol/l', 1 / 59.0, '[LC] uric acid mg/dL x 0.059 = mmol/L; [ARITH] 1 mmol = 1000 µmol'),
  ('bilirubin_total', 'umol/l', 1 / 17.1, '[LC] bilirubin (total) mg/dL x 17.1 = µmol/L'),
  ('bilirubin_direct', 'umol/l', 1 / 17.1, '[LC] bilirubin (direct) mg/dL x 17.1 = µmol/L'),
  ('albumin', 'g/l', 0.1, '[LC] albumin g/dL x 10 = g/L'),
  ('total_protein', 'g/l', 0.1, '[LC] protein (total) g/dL x 10 = g/L'),
  ('calcium', 'mmol/l', 1 / 0.25, '[LC] calcium mg/dL x 0.25 = mmol/L'),
  ('phosphorus', 'mmol/l', 1 / 0.323, '[LC] phosphorus mg/dL x 0.323 = mmol/L'),
  ('magnesium', 'mmol/l', 1 / 0.4114, '[LC] magnesium mg/dL x 0.4114 = mmol/L'),
  ('serum_iron', 'umol/l', 1 / 0.179, '[LC] iron µg/dL x 0.179 = µmol/L'),
  ('tibc', 'umol/l', 1 / 0.179, '[LC] TIBC µg/dL x 0.179 = µmol/L'),
  ('ferritin', 'ug/l', 1, '[LC] ferritin ng/mL x 1 = µg/L'),
  ('vitamin_b12', 'pmol/l', 1 / 0.738, '[LC] vitamin B12 ng/mL x 738 = pmol/L; [ARITH] 1 ng = 1000 pg'),
  ('vitamin_b12', 'ng/ml', 1000, '[ARITH] 1 ng/mL = 1000 pg/mL'),
  ('folate', 'nmol/l', 1 / 2.265, '[LC] folate ng/mL x 2.265 = nmol/L'),
  ('t4_total', 'nmol/l', 1 / 12.9, '[LC] thyroxine (total) µg/dL x 12.9 = nmol/L'),
  ('ft4', 'pmol/l', 1 / 12.9, '[LC] thyroxine (free) ng/dL x 12.9 = pmol/L'),
  ('t3_total', 'nmol/l', 1 / 0.0154, '[LC] triiodothyronine (total) ng/dL x 0.0154 = nmol/L'),
  ('t3_total', 'ng/ml', 100, '[ARITH] 1 ng/mL = 100 ng/dL'),
  ('haemoglobin', 'g/l', 0.1, '[ARITH] 1 g/L = 0.1 g/dL'),
  ('mchc', 'g/l', 0.1, '[ARITH] 1 g/L = 0.1 g/dL'),
  ('tsh', 'miu/l', 1, '[ARITH] 1 mIU/L = 1 µIU/mL'),
  ('crp', 'mg/dl', 10, '[ARITH] 1 mg/dL = 10 mg/L'),
  ('hs_crp', 'mg/dl', 10, '[ARITH] 1 mg/dL = 10 mg/L'),
  ('wbc_count', '/ul', 0.001, '[ARITH] cells per µL / 1000 = 10^3/µL'),
  ('wbc_count', '10^9/l', 1, '[ARITH] 10^9/L = 10^3/µL'),
  ('platelet_count', '/ul', 0.001, '[ARITH] cells per µL / 1000 = 10^3/µL'),
  ('platelet_count', '10^9/l', 1, '[ARITH] 10^9/L = 10^3/µL'),
  ('platelet_count', '10^5/ul', 100, '[ARITH] 1 lakh = 10^5, so lakh/µL x 100 = 10^3/µL'),
  ('abs_neutrophils', '/ul', 0.001, '[ARITH] cells per µL / 1000 = 10^3/µL'),
  ('abs_lymphocytes', '/ul', 0.001, '[ARITH] cells per µL / 1000 = 10^3/µL'),
  ('abs_eosinophils', '/ul', 0.001, '[ARITH] cells per µL / 1000 = 10^3/µL'),
  ('rbc_count', '10^12/l', 1, '[ARITH] 10^12/L = 10^6/µL'),
  ('sodium', 'meq/l', 1, '[VAL] sodium ion has a single charge'),
  ('potassium', 'meq/l', 1, '[VAL] potassium ion has a single charge'),
  ('chloride', 'meq/l', 1, '[VAL] chloride ion has a single charge'),
  ('bicarbonate', 'meq/l', 1, '[VAL] bicarbonate ion has a single charge')
) as v(slug, from_unit, factor, cite)
join public.test_definitions d on d.slug = v.slug;
