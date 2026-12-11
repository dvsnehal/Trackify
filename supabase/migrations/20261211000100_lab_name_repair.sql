-- P0 (panel review): lab_name sometimes held header debris from the PDF (IDs, redaction marks,
-- file names). The app now cleans it at extraction (lib/security/redaction.ts cleanLabName).
-- This clears existing bad values; the person can type the lab name again. lab_name is not one
-- of the frozen columns of a confirmed report, so this is allowed for every status.
update public.reports set lab_name = null
where lab_name is not null and (
  length(btrim(lab_name)) not between 3 and 80
  or position('[removed]' in lab_name) > 0
  or lab_name ~ '\d{5,}'
  or lab_name ~ '[@\[\]{}<>|\\/_]'
  or lab_name ~* '\.(pdf|jpe?g|png|heic)\M'
);
