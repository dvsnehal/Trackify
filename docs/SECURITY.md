# Security

What protects the data, where each control lives, and what is not covered. Review findings are at the end.

## Data classification

Everything derived from a report (PDF, extracted text, results, summaries, timeline notes) is sensitive personal data. Account email addresses are personal data. The test dictionary is not personal data.

## Controls

| Control | Where | Verified by |
|---|---|---|
| Row Level Security on every table, per-operation policies | `supabase/migrations/*_rls.sql` | `npm run test:rls` (91 assertions, incl. "RLS enabled on every public table") |
| Access path `auth.uid()` → `organization_members` → org → profile → data | helper functions `org_role`, `is_org_member`, `can_write_org`, `is_org_owner` | RLS tests: user A against user B on every table |
| Roles: owner, caregiver, viewer | policies; viewer is in the data model but has no UI yet | RLS tests |
| `anon` has no table or function access | `*_lockdown.sql` | RLS tests |
| Private storage bucket, path `{org}/{profile}/{report}.pdf`, policies on the first path segment | `*_rls.sql` | RLS tests; e2e checks files are gone after delete |
| Signed URLs valid 5 minutes | confirm and report pages | code review |
| Sign-up gate (allow-list or pending invite) enforced by a trigger on `auth.users` | `*_functions.sql` | RLS test; e2e "not invited" |
| Config refuses open sign-ups while the AI provider may train on data | `lib/config.ts` | unit test |
| Drafts never reach charts, summaries, doctor sheet or export | `confirmed_results` view; `lib/supabase/confirmed.ts` | `lib/supabase/confirmed.test.ts`; RLS test; e2e |
| A value that failed grounding cannot be confirmed unless the user acted on it | `confirm_report()` | RLS test; e2e |
| Only `lib/ai/aiService.ts` talks to an AI provider | ESLint rule; `lib/ai/isolation.test.ts` | unit test, lint |
| No AI key or service-role key in the browser bundle | `scripts/check-bundle.mjs` | CI step; run locally at end of M1 |
| Service role used only for: rate limiter, shared alias cache, writing summary text (clients may not), account deletion | `lib/supabase/admin.ts` and its call sites | code review |
| Input validation with zod at every server action and route | `app/actions/*`, `app/api/*` | code review |
| File validation: `%PDF-` magic bytes, ≤ 10 MB, ≤ 30 pages, encrypted and unreadable files rejected | `lib/pdf/extract.ts` | unit tests (encrypted case untested) |
| Best-effort redaction before any AI call | `lib/security/redaction.ts` | unit tests on all fixtures |
| Rate limits per user and per IP on sign-in, upload, AI, invite, export; fails closed | `lib/security/rateLimit.ts`, `rate_limit_hit()` | exercised by e2e |
| No health data in logs | `lib/security/log.ts` allow-lists field names; error messages are never logged | unit test |
| Audit log (who, what, when; never values) | `audit_log`, `lib/security/audit.ts` | e2e checks rows exist |
| Security headers: nonce CSP, `X-Frame-Options: DENY`, `nosniff`, `Referrer-Policy`, `Permissions-Policy`, HSTS, `Cache-Control: private, no-store` | `proxy.ts`, `lib/security/headers.ts` | manual check |
| Every route requires a session except `/sign-in`, `/auth/*`, `/privacy` and static assets | `proxy.ts` | e2e |
| `/dev/*` returns 404 in production | `proxy.ts` | code review |
| Service worker caches one static offline page and nothing else | `public/sw.js` | code review |
| Typed confirmation for permanent deletes; files removed before rows | `app/actions/data.ts` | e2e |

## Encryption

- In transit: HTTPS everywhere in any deployment (Vercel and Supabase terminate TLS); HSTS is sent. The local stack is plain HTTP on 127.0.0.1.
- At rest: Supabase encrypts database and storage volumes by default on its cloud. The local Docker volumes are not encrypted beyond whatever the computer's disk provides.

## Known exceptions and limits

- **CSP allows inline styles** (`style-src 'unsafe-inline'`). The chart library and font loader set style attributes. Scripts remain nonce-only.
- **CSP allows framing our own Supabase origin** (`frame-src <supabase url>`). The Confirm screen shows the original PDF beside the fields from a signed URL that expires in 5 minutes. No other origin can be framed, and our pages still cannot be framed by anyone (`frame-ancestors 'none'`).
- **Redaction is best-effort.** It removes labelled header fields, emails, phone numbers and Aadhaar-shaped numbers, plus the profile's own name. An unlabelled name or address in free text will get through. Test names and values are always sent.
- **Shared alias cache.** AI-suggested test-name mappings are stored in a table all tenants read. Only the server writes it, only with a dictionary test chosen by the model, and it is flagged for the user to check. Before opening sign-ups, review this (see `docs/PRODUCTION.md`).
- **Per-IP rate limits** trust the `x-forwarded-for` header, which is reliable behind Vercel but not behind an arbitrary proxy.
- **Deleted data in backups.** On a paid Supabase plan, backups keep deleted data until they expire. The free plan has no backups.
- **No CAPTCHA, no MFA.** Acceptable while sign-up is allow-list only.
- **Encrypted-PDF rejection is untested** (no encrypted fixture).
- **CI has never run**: there is no GitHub remote yet. The same checks were run on this machine.

## Review findings (independent review, 14 Nov 2026)

A separate reviewer that did not write the code read the migrations, server actions, routes, security helpers, prompts and domain logic, queried the database catalog, and ran probe inputs against the pure functions. It reported 21 security and 11 medical-safety findings. None was rated Critical.

### Fixed

| ID | Finding | Fix | Proof |
|---|---|---|---|
| S1 (High) | AI-suggested test-name mappings in the shared alias table were treated as exact matches for every tenant, and a crafted name in one PDF could steer them | Only curated or person-confirmed aliases are exact. Unverified AI mappings are applied but always flagged. Names with unusual characters are never cached | `lib/reports/dictionary.ts`, `lib/reports/process.ts` |
| S2 (High) | The public auth API accepts password sign-up, which could let someone register an invited address before its owner | Email confirmation is now required, and every stored password is blanked by a database trigger so a password can never sign in | RLS tests "a password ... is not stored" |
| S3 (Med) | A client could set `status = 'confirmed'`, edit a confirmed report, or write summary text directly | Triggers allow only `confirm_report()` to confirm; confirmed reports are frozen; summaries are server-written only | 9 new RLS tests |
| S4 (Med) | A caregiver could move a person into their own organisation | `org_id` and `profile_id` are immutable for clients | RLS test |
| S5 (Med) | Invites could be created with any expiry and in any number | 7-day maximum, 10 pending per organisation | RLS test |
| S6 (Med) | A slow background extraction could overwrite a report the user had already typed in and saved | Extraction writes only while the report is still "extracting"; the process route no longer accepts failed reports | code |
| S7 (Med) | Opening an emailed link signed the browser in (login CSRF; mail scanners used up links) | The link opens a page; only pressing its button signs in | `app/auth/confirm/page.tsx` |
| S8 (Med) | AI summary wording could run after consent was withdrawn | Gated on current consent | `app/actions/reports.ts` |
| S9 (Med) | Redaction missed common header layouts | Added: `Patient`, DOB, S/O-style lines, table layouts with no colon, titled names, landlines, address continuation lines; the Aadhaar rule no longer eats result rows | 12 new unit tests |
| S10, S12, S13, S14 (Low) | Consent rows rewritable; invites un-cancellable; TRUNCATE granted; helper functions revealed organisation ids | Column grants and triggers; TRUNCATE revoked; helpers return null to non-members | RLS tests |
| S11 (Low) | Viewers could add audit rows | Audit insert needs write access | RLS test |
| S15 (Low, part) | Sign-in limit was per IP only; codes lasted an hour | Per-email limit added; codes last 10 minutes | code, `supabase/config.toml` |
| S16, S17, S19, S20, S21 (Low) | CSV formula cells; account delete without row check; static paths without headers; inaccurate caregiver and privacy wording | All fixed | code |
| M1 (High) | The summary check could be passed by inverted, swapped, advisory or non-ASCII text | Replaced with an allow-list vocabulary plus a per-test check of numbers, direction and range position | `lib/domain/summary-check.ts`; 20 unit tests incl. the reviewer's attack strings |
| M2 (High) | Free-text names of unmapped tests reached summaries and the AI prompt | Only dictionary tests enter summary facts | unit test |
| M3 (High) | Grounding accepted a value found anywhere on the page, flipped qualitative results, and dropped comparators | The value must be on its own test's line, not only in the range column, with polarity and comparator intact; units and ranges not printed on the page are flagged | 5 new unit tests |
| M4 (Med) | Low-confidence, unknown-unit and unmapped rows could be confirmed untouched | `confirm_report()` blocks any row needing attention until it is corrected, ticked or deleted | RLS test |
| M5 (Med) | Blood-test aliases applied under urine headings; ambiguous aliases | No blood alias is applied under urine, fluid, stool or 24-hour headings; ambiguous aliases removed | unit test |
| M6, M7, M8, M9 (Med/Low) | A value exactly on a one-sided bound shown as "within"; decimal commas read as thousands; "<0.5" plotted as a measurement; unreadable numeric values unflagged | Position is left blank on the bound and the report's own range wording is quoted; `5,6` is not a number; limit values are kept off the chart line; unreadable values are flagged | unit tests |

### Accepted for the family prototype, to revisit before any wider use

- **S5, part:** someone you invite can sign up, gets their own space, and can upload to the AI provider and invite others. This is within "invite-only", but it means the group can grow beyond your direct invitations.
- **S5, part:** the database switch `app_settings.open_signups` is separate from the `ALLOW_NON_FAMILY_SIGNUPS` setting. Changing the database switch alone would open sign-ups without the app's safety check. Only an administrator with database access can do that.
- **S8, part:** consent is per signed-in person. If the owner withdraws, a caregiver who has consented can still upload for the family. **NEEDS LEGAL REVIEW.**
- **S15, part:** someone calling the auth service directly skips the app's own rate limiter and is held back only by the auth service's limits. Upload limits can be skipped the same way; the AI limit cannot. One "AI" unit can cover up to 13 provider calls.
- **S18:** a shared PDF that is never assigned to a person stays in the inbox folder until the next share or account deletion.
- **M3, part:** grounding cannot detect a report date read as MM/DD instead of DD/MM, or a model returning only one tier of a sex-specific range. Both are editable on the Confirm screen.
- **M10, M11:** the ruler clamps extreme values to its ends (the words beside it are exact); two earlier reports on the same date have no defined order.
- **RLS test gaps** the reviewer listed and that are still open: storage delete/update through the Storage API, the `_inbox` folder, role changes on memberships, anon function execution.

A second review after these fixes has **not** been run.
