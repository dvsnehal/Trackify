# Security

What protects the data, where each control lives, and what is not covered. Review findings are at the end.

## Data classification

Everything derived from a report (PDF, extracted text, results, summaries, timeline notes) is sensitive personal data. Account email addresses are personal data. The test dictionary is not personal data.

## Controls

| Control | Where | Verified by |
|---|---|---|
| Row Level Security on every table, per-operation policies | `supabase/migrations/*_rls.sql` | `npm run test:rls` (69 assertions, incl. "RLS enabled on every public table") |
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
| Service role used only for: rate limiter, shared alias cache, account deletion | `lib/supabase/admin.ts` and its four call sites | code review |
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
- **Redaction is best-effort.** It removes labelled header fields, emails, phone numbers and Aadhaar-shaped numbers, plus the profile's own name. An unlabelled name or address in free text will get through. Test names and values are always sent.
- **Shared alias cache.** AI-suggested test-name mappings are stored in a table all tenants read. Only the server writes it, only with a dictionary test chosen by the model, and it is flagged for the user to check. Before opening sign-ups, review this (see `docs/PRODUCTION.md`).
- **Per-IP rate limits** trust the `x-forwarded-for` header, which is reliable behind Vercel but not behind an arbitrary proxy.
- **Deleted data in backups.** On a paid Supabase plan, backups keep deleted data until they expire. The free plan has no backups.
- **No CAPTCHA, no MFA.** Acceptable while sign-up is allow-list only.
- **Encrypted-PDF rejection is untested** (no encrypted fixture).
- **CI has never run**: there is no GitHub remote yet. The same checks were run on this machine.

## Review findings

See the section added below once the independent review completes. If this section is empty, the review has not been recorded.
