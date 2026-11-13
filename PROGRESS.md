# Progress
Last updated: 14 Nov 2026 01:50 IST · Last commit: (first commit)
## Current milestone: M2 — Upload, extraction, confirm
## Next action
M2 is functionally complete; an independent security + medical-safety review (subagent) was started at the end of M2. If its findings are not recorded under "Known issues" below, re-run it (BUILD_PROMPT §10 "Independent review") and fix what it finds. Then continue M3 task 3.1 in docs/PLAN.md: confirmed-results query module + profile home test list (latest value, direction, range position, ruler), then test detail with Recharts chart, events, timeline, summaries, invites, doctor sheet, export, deletes.
## In progress (partial work)
Nothing half-done.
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
  - [ ] 2.20 Independent security + medical-safety review, fixes, merge to main
- [ ] M3 Insights, family and data rights
- [ ] M4 Hardening and handover
## Verification status
14 Nov 2026: typecheck clean · lint clean · unit 101/101 · RLS 69/69 · e2e 4/4 (onboarding; upload → confirm with edit/delete/duplicate/scanned/manual entry; share target) · production build OK at end of M1.
Eval (mock = rule-based offline reader, NOT an AI model; 12 synthetic text PDFs, 120 expected results): value 95.8% · unit 95.8% · mapping 95.8% · range 95.8% · flag 95.8% · dates 100% · 0 grounding failures · 0 values lost to redaction. The 5 misses are test names that wrap onto two lines. Real-provider eval not run (no key).
## Known issues & blockers
- Vitamin D, Free T3, urea and HbA1c unit conversions are not seeded (unverified); see docs/OPEN_QUESTIONS.md.
- Not pushed to GitHub; no remote exists yet, so CI has never run. Milestones are merged to `main` locally after the same checks pass on this machine.
- The dev server can serve a stale stylesheet after `app/globals.css` changes: restart `npm run dev` (and delete `.next`) if colours look wrong.
- Encrypted-PDF detection is implemented (pdf.js PasswordException) but has no test: no encrypted fixture could be generated with the installed tools.
- Share target is untested on a real installed Android PWA (manual steps to be written in README).
## See also: docs/DECISIONS.md, NEEDS_FROM_OWNER.md, docs/OPEN_QUESTIONS.md
