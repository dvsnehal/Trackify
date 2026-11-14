# Production checklist

In order. Do not invite anyone outside the family until sections 1 to 4 are done. "Config" means settings only; "Code" means a change to this repository.

| # | Item | Who | Effort | Kind |
|---|---|---|---|---|
| **1** | **AI provider whose terms exclude training on your data** | | | |
| 1.1 | Move to the paid Gemini API tier (or Vertex AI, or another provider with a no-training contract). This costs money: check current pricing first. | Owner | 1 hour | Config |
| 1.2 | Set `AI_API_KEY`; choose `AI_MODEL` using `npm run eval`; set `AI_PROVIDER_DATA_TRAINING=excluded`. | Owner | 30 min | Config |
| 1.3 | A different provider needs one adapter file beside `lib/ai/providers/gemini.ts`. | Developer | 2–4 hours | Code |
| 1.4 | Update the consent text in `lib/strings.ts` (it currently says Google may use the data) and bump `CONSENT_VERSION`. | Developer + lawyer | 1 hour | Code |
| 1.5 | Only now: `ALLOW_NON_FAMILY_SIGNUPS=true` **and** `update app_settings set open_signups = true;`. The app refuses to start if the first is set while training is still possible. | Owner | 10 min | Config |
| **2** | **A separate production database** | | | |
| 2.1 | New Supabase project in Mumbai (ap-south-1) on a paid plan: no auto-pause, daily backups; add point-in-time recovery if affordable. | Owner | 1 hour | Config |
| 2.2 | Apply migrations from CI (`supabase db push`), never by hand. | Developer | 2 hours | Code (CI) |
| 2.3 | Auth settings must match `supabase/config.toml`: **email confirmations on**, code lifetime 10 minutes, the sign-in email template from `supabase/templates/code.html`, site URL and redirect URL set to the real domain. | Owner | 30 min | Config |
| 2.4 | Confirm the storage bucket `reports` is private with a 10 MB limit and PDF-only. | Owner | 10 min | Config |
| 2.5 | Run `npm run test:rls` against a copy of production settings. | Developer | 1 hour | — |
| **3** | **Hosting** | | | |
| 3.1 | Vercel Pro (Hobby is for non-commercial use only). | Owner | 30 min | Config |
| 3.2 | Custom domain; production and preview environments with separate databases and keys. | Owner | 1–2 hours | Config |
| 3.3 | Set every variable in `.env.example`, including `NEXT_PUBLIC_SITE_URL`. | Owner | 20 min | Config |
| **4** | **Legal** | | | |
| 4.1 | Indian data-protection lawyer reviews `docs/PRIVACY.md`, the consent text, `app/privacy/page.tsx`, and terms of use. | Owner + lawyer | Days | — |
| 4.2 | Resolve every **NEEDS LEGAL REVIEW** item: children's verifiable consent, grievance contact, breach notification, retention, cross-border transfer, consent on withdrawal by the owner vs a caregiver. | Lawyer, then developer | Days | Some code |
| 4.3 | Confirm the app's use fits the AI provider's terms on medical use and under-18s. | Lawyer | — | — |
| **5** | **Email** | | | |
| 5.1 | A transactional email provider for sign-in codes (the built-in sender is heavily rate-limited), with SPF and DKIM on your domain. | Owner | 2 hours | Config |
| 5.2 | Optionally email caregiver invitations instead of copying a link. | Developer | 3 hours | Code |
| **6** | **Monitoring** | | | |
| 6.1 | Error tracking with health data scrubbed. The app's own logger already drops everything except allow-listed fields; keep it that way. | Developer | 3 hours | Code |
| 6.2 | Uptime check on `/sign-in`. | Owner | 20 min | Config |
| 6.3 | Alert on extraction failure rate (`extraction_runs.status <> 'ok'`). | Developer | 2 hours | Code |
| **7** | **Abuse protection** | | | |
| 7.1 | Tune the limits in `lib/security/rateLimit.ts` for real traffic; count each AI call, not each report. | Developer | 2 hours | Code |
| 7.2 | CAPTCHA on sign-in if sign-ups are opened. | Developer | 3 hours | Code + config |
| 7.3 | Decide what an invited person may do (see `docs/SECURITY.md`, accepted items). | Owner | — | Maybe code |
| 7.4 | Shared alias cache: before many tenants exist, scope unverified AI mappings per organisation or add a review step. | Developer | 4 hours | Code |
| **8** | **Incident readiness** | | | |
| 8.1 | Read `docs/RUNBOOK.md`; fill in the contacts; rehearse a key rotation once. | Owner | 2 hours | — |
| **9** | **Verification before launch** | | | |
| 9.1 | Push to GitHub and get CI green (it has never run). | Owner + developer | 1 hour | — |
| 9.2 | Run the eval on the real provider and on real reports (`npm run eval -- --private`); aim for ≥ 95% on value, unit and mapping. | Owner | 1 hour | — |
| 9.3 | Test share-from-WhatsApp on a real Android phone; test on an iPhone; test at 200% zoom and with a screen reader. | Owner | 2 hours | — |
| 9.4 | A second independent security review after the fixes in `docs/SECURITY.md`. | Developer | — | — |
| 9.5 | A doctor or pathologist reviews the 80 test descriptions and `docs/OPEN_QUESTIONS.md`. | Owner | — | Maybe code |

## Already in place for later

- `organizations.type = 'lab'`, roles (owner, caregiver, viewer), and the `plans` table with `lib/entitlements.ts`, for lab accounts and a paid tier.
- `extraction_runs` and `report_texts`, so old reports can be re-read with a better model.
- All reused copy in `lib/strings.ts`, for other languages.
- An installable web app; the same code can be wrapped with Capacitor for app stores.
