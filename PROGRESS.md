# Progress
Last updated: 14 Nov 2026 01:50 IST · Last commit: (first commit)
## Current milestone: M1 — Foundation and design system
## Next action
Build the three design directions under `app/dev/directions/<name>` (profile home, single-test trend, Confirm screen) with shared synthetic data in `app/dev/directions/data.ts`, screenshot at 360 and 1280 px into `docs/screenshots/directions/`, write `docs/DESIGN_OPTIONS.md`, then stop at the Design Approval Gate (BUILD_PROMPT §9).
## In progress (partial work)
Nothing half-done. `app/layout.tsx` is still the scaffold default and fails typecheck on `LayoutProps` (fixed when the real layout is written).
## Milestones
- [ ] M1 Foundation and design system
  - [x] 1.1 Skills inventory, CLAUDE.md, PROGRESS.md, branch, .gitignore
  - [x] 1.2 External facts verified (docs/DECISIONS.md)
  - [x] 1.3 NEEDS_FROM_OWNER.md, .env.example
  - [x] 1.4 Scaffold Next.js 16 + TS strict + Tailwind 4 + ESLint + Prettier + Vitest
  - [x] 1.5 Supabase local stack running
  - [x] 1.6–1.10 Migrations applied cleanly (schema, rls, functions, dictionary, lockdown)
  - [x] 1.11–1.12 pgTAP RLS tests (69 assertions)
  - [x] 1.15 Generated types
  - [x] 1.16–1.22 config, Supabase clients, proxy (session, CSP, route protection), normalize, domain, security helpers
  - [ ] 1.23 Server actions (sign-in, consent, profiles)
  - [ ] 1.24 GitHub Actions CI
  - [ ] 1.25–1.30 Design directions and the Design Approval Gate
  - [ ] 1.31–1.39 Design system and first screens
- [ ] M2 Upload, extraction, confirm
- [ ] M3 Insights, family and data rights
- [ ] M4 Hardening and handover
## Verification status
14 Nov 2026: unit 75/75 pass · RLS 69/69 pass · typecheck: 1 known error (scaffold layout) · lint, e2e, eval: not run yet.
## Known issues & blockers
- Vitamin D, Free T3, urea and HbA1c unit conversions are not seeded (unverified); see docs/OPEN_QUESTIONS.md.
- Not pushed to GitHub; no remote exists yet. CI workflow will be written but cannot run until the owner creates a repository (NEEDS_FROM_OWNER.md §3).
## See also: docs/DECISIONS.md, NEEDS_FROM_OWNER.md, docs/OPEN_QUESTIONS.md
