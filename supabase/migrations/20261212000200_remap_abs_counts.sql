-- Results saved before abs_monocytes / abs_basophils existed were kept under their printed name
-- (no test, value as printed). Link them now, so they join the same trend as new reports, and
-- convert value and printed range with the cited [ARITH] factors from the previous migration.
-- Rows in a unit with no conversion are left as they are.
with candidates as (
  select r.id, d.id as test_id, d.canonical_unit,
         regexp_replace(regexp_replace(regexp_replace(lower(translate(coalesce(r.unit_raw, ''), 'μµ', 'uu')), '\s', '', 'g'),
           'cu\.?mm|cmm|mm\^?3', 'ul', 'g'), '^cells/', '/') as unit_key
  from public.test_results r
  join public.test_aliases a on a.alias_normalized = public.normalize_alias(r.original_name) and a.verified
  join public.test_definitions d on d.id = a.test_id and d.slug in ('abs_monocytes', 'abs_basophils')
  where r.test_id is null
), factors as (
  select c.id, c.test_id, c.canonical_unit,
         case when c.unit_key in ('10^3/ul', 'x10^3/ul', 'k/ul') then 1 else u.factor end as factor
  from candidates c
  left join public.unit_conversions u on u.test_id = c.test_id and u.from_unit = c.unit_key
)
update public.test_results r
set test_id = f.test_id,
    value_canonical = r.value_numeric * f.factor,
    unit_canonical = f.canonical_unit,
    ref_low = r.ref_low * f.factor,
    ref_high = r.ref_high * f.factor,
    attention = array_remove(r.attention, 'unmapped')
from factors f
where r.id = f.id and f.factor is not null;
