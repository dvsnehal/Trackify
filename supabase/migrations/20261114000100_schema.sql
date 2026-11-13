-- Core schema. RLS policies live in the next migration; every table here gets RLS enabled there.

create table public.plans (
  id text primary key,
  name text not null,
  max_profiles int,            -- null = unlimited
  max_reports_per_month int,   -- null = unlimited
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
insert into public.plans (id, name) values ('free', 'Free');

create table public.organizations (
  id uuid primary key default gen_random_uuid(),
  type text not null default 'personal' check (type in ('personal', 'lab')),
  name text not null check (char_length(name) between 1 and 120),
  plan text not null default 'free' references public.plans (id),
  created_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.organization_members (
  org_id uuid not null references public.organizations (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  role text not null check (role in ('owner', 'caregiver', 'viewer')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (org_id, user_id)
);
create index on public.organization_members (user_id);

create table public.caregiver_invites (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations (id) on delete cascade,
  email text not null check (email = lower(email)),
  role text not null default 'caregiver' check (role in ('caregiver', 'viewer')),
  token_hash text not null unique,  -- sha256 hex of the token; the token itself is never stored
  expires_at timestamptz not null,
  accepted_at timestamptz,
  revoked_at timestamptz,
  invited_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index on public.caregiver_invites (org_id);

create table public.profiles (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations (id) on delete cascade,
  display_name text not null check (char_length(display_name) between 1 and 80),
  date_of_birth date,
  sex text check (sex in ('female', 'male', 'other')),
  relation_to_owner text not null default 'self',
  guardian_attested_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, org_id)
);
create index on public.profiles (org_id);

create table public.consents (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  consent_version text not null,
  accepted_at timestamptz not null default now(),
  withdrawn_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index on public.consents (user_id);

create table public.reports (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null,
  profile_id uuid not null,
  lab_name text,
  report_date date,
  collected_at date,
  file_path text not null,
  file_sha256 text not null,
  page_count int,
  status text not null default 'uploaded'
    check (status in ('uploaded', 'extracting', 'needs_review', 'confirmed', 'failed', 'unsupported')),
  source text not null default 'upload' check (source in ('upload', 'share_target')),
  confirmed_at timestamptz,
  confirmed_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  -- composite FK keeps org_id honest: a report can never point at another org's profile
  foreign key (profile_id, org_id) references public.profiles (id, org_id) on delete cascade,
  unique (profile_id, file_sha256),
  unique (id, profile_id)
);
create index on public.reports (profile_id, report_date);

create table public.report_texts (
  report_id uuid primary key references public.reports (id) on delete cascade,
  raw_text text not null,
  extractor_version text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.extraction_runs (
  id uuid primary key default gen_random_uuid(),
  report_id uuid not null references public.reports (id) on delete cascade,
  provider text not null,
  model text not null,
  prompt_version text not null,
  status text not null check (status in ('ok', 'invalid_output', 'error')),
  latency_ms int,
  input_tokens int,
  output_tokens int,
  error_code text,
  raw_output jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index on public.extraction_runs (report_id);

create table public.test_definitions (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,  -- stable key used by seeds and the AI mapping prompt
  canonical_name text not null,
  short_name text not null,
  category text not null,
  canonical_unit text,
  value_type text not null default 'numeric' check (value_type in ('numeric', 'qualitative')),
  plain_description text not null,
  loinc_code text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.test_aliases (
  alias_normalized text primary key,
  test_id uuid not null references public.test_definitions (id) on delete cascade,
  source text not null check (source in ('seed', 'ai', 'user')),
  confidence numeric,
  verified boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.unit_conversions (
  test_id uuid not null references public.test_definitions (id) on delete cascade,
  from_unit text not null,  -- normalised unit key, see lib/normalize/units.ts
  to_unit text not null,    -- always the test's canonical unit
  factor numeric not null,
  "offset" numeric not null default 0,  -- canonical = raw * factor + offset
  source_citation text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (test_id, from_unit)
);

create table public.test_results (
  id uuid primary key default gen_random_uuid(),
  report_id uuid not null,
  profile_id uuid not null,
  test_id uuid references public.test_definitions (id) on delete set null,
  original_name text not null,
  section text,
  sort_order int not null default 0,
  value_raw text not null,
  value_numeric numeric,
  comparator text check (comparator in ('<', '>', '<=', '>=')),
  value_text text,
  unit_raw text,
  value_canonical numeric,
  unit_canonical text,
  ref_low numeric,
  ref_high numeric,
  ref_text text,
  lab_flag text check (lab_flag in ('H', 'L')),
  page_number int,
  grounding_ok boolean not null default false,
  attention text[] not null default '{}',  -- 'ungrounded' | 'unmapped' | 'unit_unknown' | 'low_confidence'
  status text not null default 'draft' check (status in ('draft', 'confirmed')),
  edited_by_user boolean not null default false,
  original_ai_value text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  foreign key (report_id, profile_id) references public.reports (id, profile_id) on delete cascade
);
create index on public.test_results (profile_id, test_id, report_id);
create index on public.test_results (report_id);

create table public.treatment_events (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null references public.profiles (id) on delete cascade,
  event_date date not null,
  type text not null check (type in (
    'medication_started', 'dose_changed', 'medication_stopped',
    'supplement_started', 'supplement_stopped', 'other')),
  label text not null check (char_length(label) between 1 and 80),
  notes text check (char_length(notes) <= 500),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index on public.treatment_events (profile_id, event_date);

create table public.report_summaries (
  report_id uuid primary key references public.reports (id) on delete cascade,
  text text not null,
  facts jsonb not null,
  generator text not null check (generator in ('ai', 'template')),
  model text,
  prompt_version text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Who / what / when only. Never values.
create table public.audit_log (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations (id) on delete cascade,
  actor_user_id uuid references auth.users (id) on delete set null,
  action text not null check (action in (
    'report_uploaded', 'report_confirmed', 'report_deleted', 'value_edited', 'data_exported',
    'profile_created', 'profile_deleted', 'account_deleted', 'consent_accepted', 'consent_withdrawn',
    'invite_created', 'invite_revoked', 'invite_accepted', 'member_removed')),
  entity_type text not null,
  entity_id uuid,
  created_at timestamptz not null default now()
);
create index on public.audit_log (org_id, created_at);

-- Postgres-backed rate limiting (free). Only the service role touches this.
create table public.rate_limits (
  key text not null,
  window_start timestamptz not null,
  count int not null default 1,
  primary key (key, window_start)
);

-- Sign-up gate (BUILD_PROMPT §6): invite / allow-list only until open_signups is switched on.
create table public.signup_allowlist (
  email text primary key check (email = lower(email)),
  created_at timestamptz not null default now()
);
create table public.app_settings (
  id boolean primary key default true check (id),  -- single row
  open_signups boolean not null default false,
  updated_at timestamptz not null default now()
);
insert into public.app_settings default values;

-- updated_at maintenance
create function public.set_updated_at() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.updated_at = now();
  return new;
end $$;

do $$
declare t text;
begin
  for t in
    select table_name from information_schema.columns
    where table_schema = 'public' and column_name = 'updated_at'
  loop
    execute format(
      'create trigger set_updated_at before update on public.%I for each row execute function public.set_updated_at()', t);
  end loop;
end $$;

-- Trends, summaries, exports-as-confirmed and the doctor sheet read ONLY from this view (§5.8).
create view public.confirmed_results with (security_invoker = true) as
select r.*, rep.report_date, rep.collected_at, rep.lab_name
from public.test_results r
join public.reports rep on rep.id = r.report_id
where r.status = 'confirmed' and rep.status = 'confirmed';
