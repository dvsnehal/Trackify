-- Add the two absolute white-cell counts that were missing (neutrophils, lymphocytes and
-- eosinophils were already there). Same shape and same [ARITH] conversions as their siblings.
insert into public.test_definitions (slug, canonical_name, short_name, category, canonical_unit, value_type, plain_description) values
('abs_monocytes', 'Absolute Monocyte Count', 'Abs Monocytes', 'CBC', '10^3/µL', 'numeric', 'The number of monocytes in a volume of blood.'),
('abs_basophils', 'Absolute Basophil Count', 'Abs Basophils', 'CBC', '10^3/µL', 'numeric', 'The number of basophils in a volume of blood.');

insert into public.test_aliases (alias_normalized, test_id, source, confidence, verified)
select v.alias, d.id, 'seed', 1, true
from (values
  ('absolute monocyte count', 'abs_monocytes'), ('abs monocytes', 'abs_monocytes'), ('absolute monocytes', 'abs_monocytes'), ('monocytes absolute', 'abs_monocytes'),
  ('absolute basophil count', 'abs_basophils'), ('abs basophils', 'abs_basophils'), ('absolute basophils', 'abs_basophils'), ('basophils absolute', 'abs_basophils')
) as v(alias, slug)
join public.test_definitions d on d.slug = v.slug
-- the AI cache may already hold these names as "not recognised": a reviewed seed replaces any unverified guess
on conflict (alias_normalized) do update
  set test_id = excluded.test_id, source = 'seed', confidence = 1, verified = true
  where public.test_aliases.verified = false;

-- [ARITH] Pure unit arithmetic: 1 cu mm = 1 µL, and 10^9/L = 10^3/µL.
insert into public.unit_conversions (test_id, from_unit, to_unit, factor, source_citation)
select d.id, v.from_unit, d.canonical_unit, v.factor, v.cite
from (values
  ('abs_monocytes', '/ul', 0.001, '[ARITH] cells per µL / 1000 = 10^3/µL'),
  ('abs_monocytes', '10^9/l', 1, '[ARITH] 10^9/L = 10^3/µL'),
  ('abs_basophils', '/ul', 0.001, '[ARITH] cells per µL / 1000 = 10^3/µL'),
  ('abs_basophils', '10^9/l', 1, '[ARITH] 10^9/L = 10^3/µL')
) as v(slug, from_unit, factor, cite)
join public.test_definitions d on d.slug = v.slug;
