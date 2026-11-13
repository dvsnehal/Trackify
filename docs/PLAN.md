# Plan — Medical Report Tracker v1

Source of truth for scope: `BUILD_PROMPT.md`. This file covers architecture, data model, task breakdown, risks, and deviations. Track task state in `PROGRESS.md`, not here.

Principles: simplest design that satisfies the spec. No queue, no worker service, no extra abstraction layer. One Next.js app, one Supabase project, one AI module. Package manager: npm (the spec's commands are `npm run ...`). Supabase CLI is an npm devDependency, run through `npx supabase`.

Items marked **(verify in 1.2)** are external facts that have not been checked yet and must be confirmed against official docs before code relies on them.

## 1. Architecture

### 1.1 Layout

Follows Section 4.1 exactly. Additions inside that layout only:

- `app/(auth)/` sign-in, auth callback, invite accept. `app/(app)/` everything behind a session. `app/api/` route handlers. `app/dev/` design directions and styleguide.
- `lib/config.ts` zod-parsed env, server-only. `lib/strings.ts` all UI copy. `lib/format.ts` dates, numbers, IST.
- `lib/supabase/queries/confirmedResults.ts` the only read path used by trends, summaries, export and doctor sheet.
- `public/sw.js` hand-written service worker (no PWA library).

### 1.2 Upload -> extract -> confirm

```
Browser                         Next.js server                         Supabase
1 POST /api/reports ----------> auth, consent, entitlement,
                              rate limit; insert reports row ------> reports (status=uploaded)
<--------- report_id, path
2 storage.upload(path, file) ----------------------------------------> private bucket (RLS on path prefix)
3 POST /api/reports/:id/process
                              claim row (status -> extracting)
                              download; validate %PDF, size, pages,
                              encryption; SHA-256; duplicate check
<--- 202 | 409 duplicate | 422 invalid (object + row removed)
                              after(): text -> scanned check ->
                              redact -> aiService.extractReport ->
                              map names -> parse -> convert units ->
                              grounding -> insert draft results ---> status=needs_review | unsupported | failed
4 GET /api/reports/:id/status   (poll every 2 s)
5 redirect to /reports/:id/confirm when needs_review
6 Save -> rpc confirm_report()  one transaction ----------------------> results + report = confirmed
                              after(): facts -> summary (template first, AI phrasing if it passes the post-check)
```

Notes:

- **Step 2 goes browser -> Storage directly**, authorised by the storage RLS policy and the user's own session. Reason: Vercel functions cap request bodies at about 4.5 MB **(verify in 1.2)**, below the spec's 10 MB. The bucket enforces `file_size_limit = 10MB` and `allowed_mime_types = application/pdf`. Nothing is trusted until step 3 re-validates server-side.
- **Share target** (`POST /share-target`, multipart) has to go through our origin, so it is subject to the platform body limit. The handler streams the file to `{org_id}/_inbox/{uuid}.pdf` in the user's personal org. With one profile it goes straight on. With several it shows "Which person is this report for?", then moves the object to its final path and joins the flow at step 3. Inbox objects older than 24 h are removed on the user's next upload.
- **Async processing** uses Next.js `after()` inside the process route. No queue. The route sets `maxDuration` (target 60 s; Hobby limit **verify in 1.2**). Budget: `AI_TIMEOUT_MS` 25 s, `AI_MAX_RETRIES` 1.
- **Claim and recovery.** The claim is one conditional update: `status in ('uploaded','failed')`, or `status='extracting'` with `updated_at` older than 3 minutes. The process route is therefore idempotent. The status endpoint reports a stale `extracting` row as stalled, and the UI offers "Try again" or "Enter values yourself".
- **Failure always lands somewhere usable**: `failed` opens the same Confirm screen empty, for manual entry. `unsupported` shows the scanned-PDF message.
- **Draft isolation.** `confirmed_results` is a `security_invoker` view (result `status='confirmed'` and report `status='confirmed'`). Trends, summaries, export and doctor sheet read only through `lib/supabase/queries/confirmedResults.ts`. A unit test fails if any file under `lib/domain`, the trends routes, the export route or the doctor sheet references `test_results` directly.
- **Confirm is atomic.** `confirm_report(report_id)` (security invoker, so RLS applies) rejects if any row has `grounding_ok=false and edited_by_user=false`. Otherwise it confirms results and report together and marks the aliases used as verified. A red row is resolved by editing it, deleting it, or tapping "I checked this against the PDF" (stored as `edited_by_user=true`, value unchanged).

### 1.3 AI isolation

- `lib/ai/aiService.ts` exports `extractReport`, `mapTestName`, `writeSummary` and nothing else. It picks the adapter from `AI_PROVIDER`. With no `AI_API_KEY` it uses the mock.
- `lib/ai/providers/{types,gemini,mock}.ts`. `AIProvider` has one method: `generateJson({ prompt, schema, timeoutMs })` returning `{ json, inputTokens, outputTokens }`.
- The wrapper in `aiService` does everything in Section 4.2:
- loads the versioned prompt and requests structured JSON;
- validates with zod, retries once with the zod error appended;
- backs off on 429 and timeouts;
- writes an `extraction_runs` row (metadata only in logs; `raw_output` sits in the RLS-protected table).
- **Caching.** `test_aliases` is the mapping cache. `extraction_runs` plus the report status prevent re-sending a report. `report_summaries` is the summary cache.
- **Enforcement:**
- ESLint `no-restricted-imports` bans the provider SDK outside `lib/ai/providers/` and bans `lib/ai/providers/*` outside `aiService.ts`.
- A Vitest test greps the repo for the same.
- `import 'server-only'` in `lib/ai/*` and `lib/config.ts`.
- A post-build script greps `.next/static` for `AI_API_KEY`, `SUPABASE_SERVICE_ROLE_KEY` and the provider SDK name.
- **Mock provider.**
- Synthetic PDFs carry a visible `Fixture-ID: Sxx` line. The mock returns the matching `*.truth.json`.
- Any other PDF returns an empty extraction, which exercises the manual-entry path.
- `mapTestName` returns `unknown`. `writeSummary` returns an empty string, so the template is used.
- Mock eval numbers therefore validate the pipeline (mapping, parsing, units, grounding), not extraction accuracy. Say so in `eval/report.md`.

### 1.4 Other cross-cutting choices

- **Auth.** Email OTP / magic link through `@supabase/ssr`. Session refresh and route protection live in middleware (Next 16 may name this file `proxy.ts`; **verify in 1.2**). Locally, mail lands in the Supabase mail viewer. E2E signs in with `auth.admin.generateLink` using the local service key.
- **Service role is used only for:**
- the rate-limit counter;
- writing AI/user aliases to the shared dictionary;
- account deletion (`auth.admin.deleteUser`);
- invite acceptance (through a definer function, see 2.5).

It is never used for user-initiated reads.
- **Deletes.** Remove storage objects by prefix first, then delete rows (cascade). A crash in between leaves rows pointing at missing files, which is retriable. The opposite order would orphan health files.
- **Export.** A route handler streams a ZIP (`fflate`) of JSON + CSV + PDFs. Vercel's response size limit and whether streaming is exempt: **verify in 1.2**. Fallback if not exempt: the browser fetches the JSON/CSV and signed PDF URLs and builds the ZIP client-side with the same library.
- **Charts.** Recharts lives only in `'use client'` leaf components that receive plain arrays from server components. Doctor-sheet sparklines are a hand-written SVG polyline server component, so print never depends on client layout.
- **Security headers.** Set in middleware with a per-request CSP nonce. Rate limiting is called at the top of the upload, process, share-target, summary and invite handlers.
- **PWA.** `manifest.webmanifest` with `share_target`. `sw.js` caches `offline.html` and hashed static assets only, never HTML or API responses.

## 2. Data model

Conventions: UUID primary keys (`gen_random_uuid()`), `created_at` / `updated_at` with a shared `set_updated_at` trigger, hard delete with cascades, no soft delete anywhere in v1. RLS is enabled on every table. A pgTAP test asserts no public table has RLS off.

### 2.1 Tenancy

| Table | Columns | Keys and cascade |
|---|---|---|
| `plans` | `id text` ('free'), `limits jsonb` | PK `id`. One seeded row. |
| `organizations` | `id, type ('personal'\|'lab'), name, plan, created_by` | `plan` -> `plans`. `created_by` -> `auth.users` ON DELETE CASCADE (revisit when lab orgs exist). |
| `organization_members` | `org_id, user_id, role ('owner'\|'caregiver'\|'viewer')` | PK `(org_id, user_id)`. Both FKs CASCADE. |
| `profiles` | `id, org_id, display_name, date_of_birth?, sex?, relation_to_owner, guardian_attested_at?` | `org_id` CASCADE. Unique `(id, org_id)` for the composite FK from `reports`. CHECK: `guardian_attested_at` not null when DOB is under 18 (also enforced in the server action). |
| `consents` | `id, user_id, consent_version, accepted_at, withdrawn_at?` | `user_id` -> `auth.users` CASCADE. |
| `caregiver_invites` (implied) | `id, org_id, email citext, role, token_hash (sha-256, unique), expires_at, revoked_at?, accepted_at?, accepted_by?, invited_by` | `org_id` CASCADE. The raw token is shown once and never stored. |
| `signup_allowlist` (implied) | `email citext PK, added_by?, created_at` | No client policies. Seeded locally with test emails. |

A caregiver invite adds the user to the owner's personal org, so they see all profiles in it. Per-profile sharing is not in v1 (record in `DECISIONS.md`).

### 2.2 Reports and results

| Table | Columns | Keys and cascade |
|---|---|---|
| `reports` | `id, org_id, profile_id, lab_name, report_date, collected_at?, file_path, file_sha256?, page_count, status, source, confirmed_at, confirmed_by` + added: `error_code?`, `patient_mismatch bool` | FK `(profile_id, org_id)` -> `profiles(id, org_id)` CASCADE (guarantees org/profile consistency). Unique `(profile_id, file_sha256)`; the hash is null until server validation. `confirmed_by` SET NULL. Index `(profile_id, report_date)`. |
| `report_texts` | `report_id, raw_text, extractor_version` | PK and FK `report_id` CASCADE. Stores unredacted text (needed for grounding and re-runs). |
| `extraction_runs` | `id, report_id, provider, model, prompt_version, status, latency_ms, input_tokens, output_tokens, error_code, raw_output jsonb` | `report_id` CASCADE. |
| `test_results` | all Section 7 columns + added: `section_raw?`, `sort_order` | `report_id` CASCADE, `profile_id` CASCADE, `test_id` -> `test_definitions` RESTRICT. Index `(profile_id, test_id, report_id)`. |
| `report_summaries` | `report_id, text, facts jsonb, generator ('ai'\|'template'), model, prompt_version` | PK and FK `report_id` CASCADE. |
| `treatment_events` | `id, profile_id, event_date, type, label, notes` | `profile_id` CASCADE. |
| `confirmed_results` (view) | confirmed results joined to confirmed reports | `security_invoker = true`. |

### 2.3 Dictionary (global reference data)

| Table | Columns | Keys and cascade |
|---|---|---|
| `test_definitions` | `id, canonical_name, short_name, category, canonical_unit, value_type, plain_description, loinc_code?` | Unique `canonical_name`. |
| `test_aliases` | `alias_normalized (unique), test_id, source, confidence, verified, created_at` | `test_id` CASCADE. Index on `alias_normalized` (from the unique constraint). |
| `unit_conversions` | `test_id, from_unit, to_unit, factor, offset_value, source_citation NOT NULL` | PK `(test_id, from_unit, to_unit)`. `test_id` CASCADE. Column is `offset_value` because `offset` is a reserved word. |

Seed rules:

- A conversion factor without a verifiable citation is not seeded. It goes to `docs/OPEN_QUESTIONS.md`.
- `loinc_code` stays null unless verified.
- `plain_description` texts are neutral drafts, flagged for owner/clinician review.

### 2.4 Operations

| Table | Columns | Notes |
|---|---|---|
| `audit_log` | `id, org_id, actor_user_id, action, entity_type, entity_id, created_at` | `org_id` CASCADE, actor SET NULL, `entity_id` has no FK. Never stores values. Removed with the org on account deletion (document in `PRIVACY.md`). |
| `rate_limits` (implied) | `key text, window_start timestamptz, count int` | PK `(key, window_start)`. Keys like `upload:user:<uid>` and `upload:ip:<hash>`. Old windows are deleted inside the hit function. |

`private.rate_limit_hit(key, max, window_seconds) returns boolean` does an atomic `insert ... on conflict do update` and returns whether the caller is under the limit. Execute is granted to `service_role` only. It is called from `lib/security/rateLimit.ts`.

### 2.5 RLS approach

Access path: `auth.uid()` -> `organization_members` -> `organizations` -> `profiles` -> data.

Helper functions live in a non-exposed `private` schema. All are `SECURITY DEFINER`, `STABLE`, `set search_path = ''`, with execute granted to `authenticated`. They read `organization_members` without triggering its own policies, which is what prevents policy recursion:

- `private.is_org_member(org_id uuid)`
- `private.has_org_role(org_id uuid, roles text[])`
- `private.can_read_profile(profile_id uuid)` / `private.can_write_profile(profile_id uuid)`: resolve profile -> org, then membership (write = owner or caregiver)
- `private.can_read_report(report_id uuid)` / `private.can_write_report(report_id uuid)`
- `private.storage_org(name text)`: first path segment as uuid, null if malformed, so bad paths deny instead of erroring

Per-operation policies, all `TO authenticated` (anon has none):

| Table(s) | select | insert | update | delete |
|---|---|---|---|---|
| `organizations` | member | none (trigger creates) | owner | owner |
| `organization_members` | member of the org | none (invite function only) | owner | owner, or own row (leave) |
| `profiles` | member | owner/caregiver | owner/caregiver | owner |
| `reports` | member | owner/caregiver | owner/caregiver | owner/caregiver |
| `report_texts`, `extraction_runs`, `test_results`, `report_summaries` | `can_read_report` | `can_write_report` | `can_write_report` | `can_write_report` |
| `treatment_events` | `can_read_profile` | `can_write_profile` | same | same |
| `consents` | `user_id = auth.uid()` | same | same | none |
| `caregiver_invites` | owner | owner | owner (revoke) | owner |
| `audit_log` | owner | member, with `actor_user_id = auth.uid()` | none | none |
| `test_definitions`, `test_aliases`, `unit_conversions`, `plans` | any authenticated | none | none | none |
| `signup_allowlist`, `rate_limits` | none | none | none | none |

Definer functions outside the policies:

- `handle_new_user()`, AFTER INSERT on `auth.users`: creates the personal org and owner membership.
- `enforce_signup_gate()`, BEFORE INSERT on `auth.users`: rejects an email that is neither in `signup_allowlist` nor on a live invite. This is the hard gate, because the anon key is public and an app-only check can be bypassed.
- `accept_invite(token_hash)`: checks expiry, revocation, single use, and that the invite email equals the caller's auth email; then inserts the membership.

The env flag `ALLOW_NON_FAMILY_SIGNUPS` is parsed in `lib/config.ts`, which throws at boot if it is `true` while `AI_PROVIDER_DATA_TRAINING=possible`. Opening sign-ups in production is a migration that drops the trigger plus the env change (document in `PRODUCTION.md`).

### 2.6 Storage

- One private bucket, `reports`.
- Object path `{org_id}/{profile_id}/{report_id}.pdf`. Inbox path `{org_id}/_inbox/{uuid}.pdf`.
- Policies on `storage.objects` for `bucket_id = 'reports'`:
- select: `is_org_member(storage_org(name))`
- insert and delete: `has_org_role(storage_org(name), '{owner,caregiver}')`
- update: owner/caregiver, both paths in the same org; exists only for the inbox move, **verify whether move needs it**
- Uploads use `upsert: false`.
- Viewing uses `createSignedUrl(path, 300)` with the user's client, so the select policy applies.
- RLS tests cover `storage.objects` the same way as tables.

## 3. Milestones

Each task is 15-45 minutes and ends with: verify, update `PROGRESS.md`, commit. Groups A-C of M1 are the non-visual groundwork and land before the Design Approval Gate.

### M1 — Foundation and design system

A. Setup
- [ ] 1.1 Inventory skills/tools. Write `CLAUDE.md` (resume protocol verbatim, Sections 1A/5/6 rules) and `PROGRESS.md`. Create branch `build/v1` and `.gitignore` (`fixtures/private/`, `.env*`, `eval/private/`).
- [ ] 1.2 Verify external facts and record them with sources in `docs/DECISIONS.md`:
- latest stable Next.js and its middleware file name; Node 26 support in Next and the Supabase CLI;
- Vercel Hobby function duration, body limit, streaming behaviour;
- Supabase free limits;
- Gemini model ID, free-tier rate limits, data-use terms;
- DPDP Rules status.
- [ ] 1.3 Write `NEEDS_FROM_OWNER.md` and `.env.example` (every variable documented).
- [ ] 1.4 Scaffold Next.js + TS strict + Tailwind + ESLint + Prettier + Vitest. Add npm scripts: `dev, build, typecheck, lint, test, test:rls, test:e2e, db:reset, db:types, eval`.
- [ ] 1.5 `npx supabase init`; `config.toml` (email OTP, site URL, bucket limits); `supabase start` smoke test. If Docker is unavailable: record it and continue with group C.

B. Schema, RLS, seed
- [ ] 1.6 Migration: `private` schema, `set_updated_at`, `plans`, `organizations`, `organization_members`, `profiles`, `consents`, helper functions.
- [ ] 1.7 Migration: `signup_allowlist`, `caregiver_invites`, `auth.users` triggers (gate + personal org), `accept_invite`.
- [ ] 1.8 Migration: `reports`, `report_texts`, `extraction_runs`, `test_results`, `report_summaries`, `treatment_events`, indexes, `confirmed_results` view, `confirm_report`.
- [ ] 1.9 Migration: dictionary tables, `audit_log`, `rate_limits` + `rate_limit_hit`.
- [ ] 1.10 Migration: all RLS policies, the bucket, storage policies.
- [ ] 1.11 pgTAP: RLS-enabled-everywhere assertion; A-vs-B isolation for tenancy tables; anon sees nothing; sign-up gate.
- [ ] 1.12 pgTAP: A-vs-B isolation for reports, results, texts, runs, summaries, events, audit, storage objects; role matrix (viewer read-only, caregiver cannot manage members).
- [ ] 1.13 Seed `test_definitions` and aliases, part 1: CBC, lipids, diabetes, thyroid.
- [ ] 1.14 Seed part 2: vitamins, iron, kidney, liver, electrolytes, calcium.
- [ ] 1.15 Seed `unit_conversions` with citations (uncited go to `OPEN_QUESTIONS.md`); local allow-list seed; `db:types` output committed.

C. Libraries, auth, CI
- [ ] 1.16 `lib/config.ts` (zod env, hard-gate assertion, test); `lib/supabase` server/browser/service factories; middleware session refresh and route protection.
- [ ] 1.17 `lib/normalize`: alias normalisation, exact lookup, strict fuzzy suggestion; tests.
- [ ] 1.18 `lib/normalize`: value, comparator and qualitative parsing (including Indian digit grouping such as `1,50,000`); range parsing (`a - b`, `< x`, `> x`, multi-tier kept as text); tests.
- [ ] 1.19 `lib/normalize`: unit normalisation and conversion from table rows; one test per seeded factor.
- [ ] 1.20 `lib/domain`: trend direction, range position, report-to-report facts (changed, new, missing); tests.
- [ ] 1.21 `lib/domain`: template summary, summary post-check (numbers, banned list, length), fixed doctor-question list and selection rules; tests.
- [ ] 1.22 `lib/security`: log redaction helper, `audit()`, security headers and CSP nonce; `lib/entitlements.ts`, `lib/strings.ts`, `lib/format.ts`; tests.
- [ ] 1.23 Server actions: sign-in (OTP), sign-out, consent accept/withdraw, profile create/update/delete with guardian attestation; zod on every input.
- [ ] 1.24 GitHub Actions: typecheck, lint, unit, `supabase start` + `supabase test db`, types-drift check, build, bundle key grep.

D. Design Approval Gate
- [ ] 1.25 Read taste-design, frontend-design, impeccable-design, dataviz. Write shared synthetic data for the direction pages.
- [ ] 1.26 Direction A: three screens under `/dev/directions/a`.
- [ ] 1.27 Direction B: three screens.
- [ ] 1.28 Direction C: three screens.
- [ ] 1.29 Screenshots at 360 and 1280 px; self-critique and accessibility check; `docs/DESIGN_OPTIONS.md` with recommendation.
- [ ] 1.30 Set `PROGRESS.md` to `WAITING: design approval`, commit, ask the owner. Record the choice in `DECISIONS.md`.

E. Design system and first screens
- [ ] 1.31 `docs/DESIGN.md`; Tailwind tokens; fonts (licence checked); delete unused direction pages.
- [ ] 1.32 Core components: button, input, field, dialog, sheet, list row, value display, status tag (icon + word), toast.
- [ ] 1.33 `/dev/styleguide`.
- [ ] 1.34 App shell: header with profile switcher, persistent footer disclaimer, loading/empty/error patterns.
- [ ] 1.35 Sign-in, OTP/callback, sign-out screens.
- [ ] 1.36 Consent screen (versioned copy, training-data disclosure) and the consent guard on app routes.
- [ ] 1.37 Profiles: create, edit, list, switcher across all orgs the user belongs to.
- [ ] 1.38 Settings stub with text-size setting (cookie, no table); manifest, icons, `sw.js`, offline page.
- [ ] 1.39 Playwright: sign-up -> consent -> profile at 360 and 1280 px, plus axe. Impeccable critique and fixes. Merge to `main` when CI is green.

### M2 — Upload, extraction, confirm

- [ ] 2.1 `lib/security/fileValidation.ts` (magic bytes, size, page count, encryption) and `lib/pdf` hashing; tests with tiny in-repo PDFs.
- [ ] 2.2 `lib/pdf` text extraction with `unpdf`: per-page lines, repeated header/footer detection, scanned detection (text density threshold); tests.
- [ ] 2.3 `lib/security/redaction.ts`: labelled-field rules (name, phone, address, patient/lab IDs, referring doctor), phone/email patterns, profile-name tokens; local patient name/age/sex parse for the mismatch warning; tests.
- [ ] 2.4 `lib/security/rateLimit.ts` on the Postgres counter; test against the local DB.
- [ ] 2.5 `lib/ai`: `schemas.ts`, `providers/types.ts`, mock provider, `aiService` wrapper (validate, retry once, backoff, `extraction_runs` write); tests with a scripted fake provider.
- [ ] 2.6 Prompts `extract.v1.md`, `map.v1.md`, `summary.v1.md` with synthetic examples; Gemini adapter (structured output); import lint rule and repo-grep test.
- [ ] 2.7 Fixture generator `scripts/generate-fixtures.ts`: HTML templates rendered to PDF with Playwright `page.pdf()` (no new dependency), SAMPLE watermark, `Fixture-ID` line. First 5 layouts.
- [ ] 2.8 Remaining fixtures: one patient over 4-6 dates, alternate names/units, qualitative and comparator values, multi-tier ranges, multi-page, one image-only. `*.truth.json` hand-checked.
- [ ] 2.9 Post-processing pipeline (`lib/domain/pipeline.ts` or similar): dictionary lookup -> AI mapping for unknowns only (cached in `test_aliases`) -> parse -> convert -> grounding (value string on the stated page, token-boundary match); tests on fixtures. Assert no truth value is lost to redaction.
- [ ] 2.10 `POST /api/reports` and browser upload to storage; entitlement, consent and rate-limit checks; audit row.
- [ ] 2.11 `POST /api/reports/:id/process` (claim, validate, duplicate, `after()` pipeline) and `GET .../status`; stalled handling.
- [ ] 2.12 Upload UI: Add report button, progress states with honest copy, friendly errors (oversized, non-PDF, encrypted, scanned, duplicate with link), iOS tip.
- [ ] 2.13 Confirm screen, read side: grouped list, attention rows pinned with reasons, original name, range, "View original PDF" (signed URL with `#page=`).
- [ ] 2.14 Confirm screen, write side: inline edit, add row, delete row, edit date and lab, "I checked this", `edited_by_user` / `original_ai_value`.
- [ ] 2.15 Save action calling `confirm_report`; manual-entry mode for failed extraction; audit rows; tests that drafts never appear in `confirmed_results`.
- [ ] 2.16 Share target: manifest entry, `/share-target` handler, inbox, person picker, inbox cleanup; manual Android test steps documented.
- [ ] 2.17 Eval runner `scripts/eval.ts` (`--mock`, real provider with small batches and 429 backoff, skip unchanged via hash of prompt + fixture), `eval/report.md`; private variant writing to gitignored `eval/private/`.
- [ ] 2.18 E2E: upload -> confirm with an edit (mock provider, 360 px); error-path e2e.
- [ ] 2.19 Run the eval; record numbers and whether mock or Gemini in `PROGRESS.md`.
- [ ] 2.20 Independent security review and medical-safety review by a separate subagent; fix or log findings; impeccable critique; merge.

### M3 — Insights, family and data rights

- [ ] 3.1 Confirmed-results query module and the grep test guarding it.
- [ ] 3.2 Profile home: tracked tests by category, latest value, date, arrow with word, range position.
- [ ] 3.3 Test detail: Recharts line chart, per-point reference range band (or latest with a note), large markers, point details on tap. Read dataviz first.
- [ ] 3.4 Event markers on charts; values table underneath; single-result value card; mixed-unit exclusion with a flag.
- [ ] 3.5 Treatment events: add/edit/delete with the fixed type list; audit.
- [ ] 3.6 Timeline view mixing reports and events.
- [ ] 3.7 Summary generation after confirm: facts -> template stored -> AI phrasing replaces it only if the post-check passes; summary card with "Generated from your confirmed values" and the disclaimer.
- [ ] 3.8 Caregiver invites: create (link shown once, copy/share), list, revoke, expiry; accept page; allow-list interaction; tests.
- [ ] 3.9 Doctor sheet: test and date-range selection with defaults; fixed-question selection.
- [ ] 3.10 Doctor sheet print view: A4 `@media print`, SVG sparklines, Web Share; Playwright one-page check for 6 tests.
- [ ] 3.11 Export ZIP (JSON, CSV, PDFs); audit; test on seeded data.
- [ ] 3.12 Delete report and delete profile: typed confirmation, storage first then rows; tests that objects are gone.
- [ ] 3.13 Delete account and consent withdrawal (stops processing, offers deletion); settings screens for caregivers, consent, privacy notice, grievance placeholder.
- [ ] 3.14 Full e2e journey from Section 11 at a mobile viewport.
- [ ] 3.15 Impeccable audit on real screenshots; fixes; before/after screenshots; merge.

### M4 — Hardening and handover

- [ ] 4.1 Axe pass on every screen; 200% zoom and Large text check; fixes.
- [ ] 4.2 Lighthouse mobile pass (target >= 90); lazy-load the chart bundle; fixes.
- [ ] 4.3 Final independent security review plus `/security-review` if available; `npm audit`; fixes.
- [ ] 4.4 `docs/SECURITY.md`, `docs/PRIVACY.md` (DPDP findings with sources, NEEDS LEGAL REVIEW markers).
- [ ] 4.5 `docs/PRODUCTION.md`, `docs/RUNBOOK.md`.
- [ ] 4.6 `README.md` for a non-expert; final `.env.example` and `NEEDS_FROM_OWNER.md`.
- [ ] 4.7 Project skills with skill-creator: `add-lab-test`, `run-extraction-eval`, `release-checklist`.
- [ ] 4.8 Re-run the eval; update `eval/report.md`.
- [ ] 4.9 Deploy only if the Vercel CLI is present and authenticated on Hobby (it is not installed today); otherwise write the deploy steps.
- [ ] 4.10 Final report and go/no-go list in `PROGRESS.md`; merge; set milestone to `DONE`.

## 4. Risks and mitigations

| Risk | Mitigation |
|---|---|
| Docker daemon not running locally | Record in `NEEDS_FROM_OWNER.md`. Continue with UI, domain logic and unit tests. Migrations and RLS tests still run in GitHub Actions, where Docker is available, so the schema is never unverified for long. |
| Supabase CLI as npm devDependency fails on Node 26 | Verify in 1.2. Fallback: pin the CLI version, or document the Homebrew install for the owner. Pin CI Node with `.nvmrc`. |
| Gemini free-tier rate and daily limits | Mock by default. Real calls only in the eval, in small batches with backoff. Results are cached; unchanged prompt + fixture pairs are skipped. In the app, a 429 after retries sets `failed` with `error_code`, and the user gets retry or manual entry. |
| Gemini free tier may train on submitted data | Consent screen says so. Redaction runs before every call. Sign-ups are gated at the DB trigger. Config refuses to boot with open sign-ups while training is possible. Paid tier is item 1 in `PRODUCTION.md`. |
| PDF layout variance (column order, wrapped rows, split tokens) | Page-aware line text with layout hints in the prompt. 12-15 varied fixtures. Private eval on real reports. The Confirm screen is the safety net and is never skipped. |
| Serverless duration | `after()` plus polling; nothing holds the user's request open. Bounded AI timeout and one retry. Stalled rows are re-claimable. Confirm the Hobby limit in 1.2 and set `maxDuration` below it. |
| Platform body limit on uploads | In-app uploads go directly to Storage. Share-target files above the limit get a clear "use Add report" message. Document as a known limitation. |
| Redaction is best-effort | Stated in the consent copy, `SECURITY.md` and the final limitations list. Rules target labelled header fields and never bare numbers. A fixture test asserts result values survive redaction; unit tests cover each rule. |
| Grounding false positives (a short value such as `5` appears elsewhere on the page) | Match on the stated page with token boundaries. Treat grounding as a necessary check only: it adds red flags and never removes the need for user confirmation. Limitation documented. |
| Grounding false negatives (split glyphs, `1,50,000`) | Normalise whitespace and digit grouping on both sides before matching. The failure mode is an extra red row, which is safe. |
| Recharts with Server Components | Client leaf components only, with plain serialisable props, a fixed-height container and dynamic import. The values table is server-rendered, so content exists without JS. Print sparklines are plain SVG. |
| Strict CSP against Next.js inline scripts and chart inline styles | Nonce-based `script-src`. Check in M1 whether `style-src` needs `'unsafe-inline'` for the chart library; if so, record the exception in `SECURITY.md`. |
| Share-target POST may arrive without the session cookie (SameSite) | Manual test on an installed Android PWA in 2.16. If unauthenticated, the handler stores nothing and redirects to sign-in with a "share it again" message. |
| Shared alias table can be polluted by one user's confirmation | Acceptable while sign-up is allow-list only. Before opening sign-ups, scope `source='user'/'ai'` aliases per org or add review. Listed in `PRODUCTION.md`. |
| Invented medical content in seeds | No factor without a citation. Descriptions are neutral and flagged for review. LOINC is null unless verified. Anything uncertain goes to `OPEN_QUESTIONS.md`. |
| Supabase free project auto-pause and auth email rate limit | Local stack for all development. Both noted in `NEEDS_FROM_OWNER.md` and `PRODUCTION.md`. |
| Session ends mid-task | Tasks are sized 15-45 minutes, with a commit and `PROGRESS.md` update at each boundary, per Section 1B. |

## 5. Deviations from locked decisions

**Section 3: none proposed.** Next.js App Router, Tailwind + Radix/shadcn, Supabase with `@supabase/ssr`, Vercel Hobby, Gemini behind `aiService`, `unpdf`, zod, Recharts, Vitest/Playwright/pgTAP, GitHub Actions and English-only locale all stand.

Adjustments to Sections 4 and 7 (not locked, but recorded so they are not silent):

1. **In-app upload goes browser -> Storage, not through the Next.js server** (Section 4.3 step 2 says the server stores the file).
 - Reason: the Vercel request body limit is below the 10 MB the spec allows.
 - Trade-off: validation happens after the object exists, so an invalid file lives in the bucket for a few seconds before the process route deletes it. Bucket-level size and MIME limits reduce this.
 - To reverse: switch to a multipart route handler and lower the size cap.
2. **`unit_conversions.offset` is named `offset_value`** because `offset` is a reserved word in Postgres.
3. **Added columns:** `reports.error_code`, `reports.patient_mismatch`, `test_results.section_raw`, `test_results.sort_order`. `reports.file_sha256` is nullable until server validation.
4. **Added tables:** `caregiver_invites`, `signup_allowlist`, `rate_limits`, `plans`. Added view: `confirmed_results`.
5. **Invite delivery is a copyable/shareable link, not an email sent by the app.** This avoids needing a transactional email provider on the free tier. The invite is still bound to the invited email address and checked at acceptance.
6. **The sign-up gate is enforced by a database trigger as well as the env flag**, because the public anon key allows calling Supabase Auth directly. Opening sign-ups is therefore a small migration plus an env change, not an env change alone.

## 6. Implementation notes (where the build differs from this plan)

Recorded by the lead session after the plan was written. `docs/DECISIONS.md` has the reasons.

- RLS helper functions live in `public` (`org_role`, `is_org_member`, `can_write_org`, `is_org_owner`, `profile_org`, `report_org`, `try_uuid`), not a `private` schema. They are `SECURITY DEFINER` with an empty `search_path` and reveal only the caller's own membership.
- `unit_conversions."offset"` keeps the spec's column name, quoted.
- `test_definitions` has a stable `slug` used by seeds and the AI mapping prompt.
- `test_results.attention text[]` stores the reasons a row needs a look. `section` (not `section_raw`).
- The sign-up gate has an `app_settings.open_signups` switch, so opening sign-ups is one SQL update plus the env change, not a migration that drops the trigger.
- `rate_limit_hit` is in `public`, execute granted to `service_role` only.
- External facts marked "verify in 1.2" were verified on 14 Nov 2026; see `docs/DECISIONS.md`.
