# Progress
Last updated: 14 Nov 2026 01:50 IST · Last commit: (first commit)
## Current milestone: M2 — Upload, extraction, confirm
## Next action
Start M2 task 2.1 in docs/PLAN.md: `lib/security/fileValidation.ts` (magic bytes, size, page count, encryption) and `lib/pdf` (unpdf text extraction, scanned detection, SHA-256), with unit tests. Then redaction (2.3), `lib/ai` (2.5–2.6), fixtures (2.7–2.8), pipeline (2.9), upload routes and UI (2.10–2.12), Confirm screen (2.13–2.15).
## In progress (partial work)
Nothing half-done.
## Milestones
- [x] M1 Foundation and design system (done 14 Nov 2026; design direction: Gauge)
  - [x] Docs, scaffold, Supabase local, migrations, RLS tests, types, libraries, proxy
  - [x] Design gate passed; docs/DESIGN.md, tokens, components, /dev/styleguide
  - [x] Sign-in (email code), consent, profiles + switcher, settings (text size), disclaimer, PWA shell
  - [x] CI workflow written (.github/workflows/ci.yml). NOT yet run: no GitHub remote exists.
- [ ] M2 Upload, extraction, confirm
- [ ] M3 Insights, family and data rights
- [ ] M4 Hardening and handover
## Verification status
14 Nov 2026: typecheck clean · lint clean · unit 75/75 · RLS 69/69 · e2e 2/2 (sign-up → consent → profile at 360 px, with axe) · production build OK · client-bundle check clean · eval: not run yet (M2).
## Known issues & blockers
- Vitamin D, Free T3, urea and HbA1c unit conversions are not seeded (unverified); see docs/OPEN_QUESTIONS.md.
- Not pushed to GitHub; no remote exists yet, so CI has never run. Milestones are merged to `main` locally after the same checks pass on this machine.
- The dev server can serve a stale stylesheet after `app/globals.css` changes: restart `npm run dev` (and delete `.next`) if colours look wrong.
## See also: docs/DECISIONS.md, NEEDS_FROM_OWNER.md, docs/OPEN_QUESTIONS.md
