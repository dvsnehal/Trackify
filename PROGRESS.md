# Progress
Last updated: 14 Nov 2026 01:50 IST · Last commit: (first commit)
## Current milestone: M4 — Hardening and handover (M2/M3 review fixes still pending, see Next action)
## Next action
1. Independent security + medical-safety review (BUILD_PROMPT §10): a review subagent was started and then resumed on 14 Nov 2026. If no "Review findings" section exists in docs/SECURITY.md, re-run the review (read-only general-purpose subagent over migrations, app/actions, app/api, lib/security, lib/domain, lib/ai/prompts, lib/strings.ts), fix Critical/High findings, and record the rest.
2. Then M4: write README.md, docs/SECURITY.md, docs/PRIVACY.md, docs/PRODUCTION.md, docs/RUNBOOK.md; Lighthouse mobile pass; `npm audit`; project skills (add-lab-test, run-extraction-eval, release-checklist); final report here; merge build/v1 into main.
## In progress (partial work)
Nothing half-done. All M3 features are built and covered by e2e/journey.spec.ts.
## Milestones
- [x] M1 Foundation and design system (done 14 Nov 2026; design direction: Gauge)
  - [x] Docs, scaffold, Supabase local, migrations, RLS tests, types, libraries, proxy
  - [x] Design gate passed; docs/DESIGN.md, tokens, components, /dev/styleguide
  - [x] Sign-in (email code), consent, profiles + switcher, settings (text size), disclaimer, PWA shell
  - [x] CI workflow written (.github/workflows/ci.yml). NOT yet run: no GitHub remote exists.
- [ ] M2 Upload, extraction, confirm
  - [x] 2.1–2.3 PDF reading + validation, redaction, grounding (unit-tested on fixtures)
  - [x] 2.4–2.6 Rate limiting, aiService (Gemini + offline rule-based mock), versioned prompts, isolation test + lint rule
  - [x] 2.7–2.8 13 synthetic fixtures + truth files (`node scripts/generate-fixtures.mjs`)
  - [x] 2.9–2.15 Pipeline, upload (browser → storage → validate → background extraction), Confirm screen, atomic confirm
  - [x] 2.16 Share target route + person picker (tested by POST in e2e; NOT tested on a real Android phone)
  - [x] 2.17–2.19 Eval runner; mock eval run (numbers below). Gemini eval NOT run: no AI_API_KEY.
  - [ ] 2.20 Independent security + medical-safety review, fixes (started; findings not yet received)
- [x] M3 Insights, family and data rights (features done 14 Nov 2026)
  - [x] Confirmed-results read path + draft-isolation guard test
  - [x] Results home (grouped by position, ruler, side-by-side table on desktop), per-test trend page with Recharts chart, range band, event markers, values table
  - [x] Treatment timeline (add/edit/delete notes), summaries (template; AI wording only if it passes the post-check)
  - [x] Caregiver invites (link, accept, cancel, remove), doctor visit sheet (one A4 page), export ZIP, delete report/profile/account with typed confirmation, consent withdrawal
  - [x] Full e2e journey; design audit on real screenshots (docs/screenshots/app/), fixes applied
- [ ] M4 Hardening and handover
## Verification status
14 Nov 2026: typecheck clean · lint clean · unit 103/103 · RLS 69/69 · e2e 5/5 (onboarding; upload → confirm; share target; full journey incl. chart marker, one-page doctor sheet PDF, caregiver invite, export ZIP contents, profile + account deletion with storage emptied) · axe: 0 violations on every screen the e2e visits · production build last run at end of M1 (re-run in M4).
Eval (mock = rule-based offline reader, NOT an AI model; 12 synthetic text PDFs, 120 expected results): value 95.8% · unit 95.8% · mapping 95.8% · range 95.8% · flag 95.8% · dates 100% · 0 grounding failures · 0 values lost to redaction. The 5 misses are test names that wrap onto two lines. Real-provider eval not run (no key).
## Known issues & blockers
- Vitamin D, Free T3, urea and HbA1c unit conversions are not seeded (unverified); see docs/OPEN_QUESTIONS.md.
- Not pushed to GitHub; no remote exists yet, so CI has never run. Milestones are merged to `main` locally after the same checks pass on this machine.
- The dev server can serve a stale stylesheet after `app/globals.css` changes: restart `npm run dev` (and delete `.next`) if colours look wrong.
- Encrypted-PDF detection is implemented (pdf.js PasswordException) but has no test: no encrypted fixture could be generated with the installed tools.
- Share target is untested on a real installed Android PWA (manual steps to be written in README).
## See also: docs/DECISIONS.md, NEEDS_FROM_OWNER.md, docs/OPEN_QUESTIONS.md
