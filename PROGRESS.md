# Progress
Last updated: 14 Nov 2026 01:50 IST · Last commit: (first commit)
## Current milestone: M1 — Foundation and design system
## Next action
Run `npx supabase start` (Docker must be running), then `npm run db:reset` to apply the four migrations in `supabase/migrations/`. Fix any SQL errors, run `npm run db:types`, then write the pgTAP RLS tests in `supabase/tests/` (task 1.11 in docs/PLAN.md).
## In progress (partial work)
Migrations are written but have NOT been applied yet (the Supabase Docker images were still downloading).
## Milestones
- [ ] M1 Foundation and design system
  - [x] 1.1 Skills inventory, CLAUDE.md, PROGRESS.md, branch, .gitignore
  - [x] 1.2 External facts verified (docs/DECISIONS.md)
  - [x] 1.3 NEEDS_FROM_OWNER.md, .env.example
  - [x] 1.4 Scaffold Next.js 16 + TS strict + Tailwind 4 + ESLint + Prettier + Vitest
  - [ ] 1.5 Supabase local stack running
  - [ ] 1.6–1.10 Migrations applied cleanly (written: schema, rls, functions, dictionary)
  - [ ] 1.11–1.12 pgTAP RLS tests
  - [ ] 1.15 Generated types
  - [ ] 1.16–1.24 Libraries, auth, server actions, CI (see docs/PLAN.md)
  - [ ] 1.25–1.30 Design directions and the Design Approval Gate
  - [ ] 1.31–1.39 Design system and first screens
- [ ] M2 Upload, extraction, confirm
- [ ] M3 Insights, family and data rights
- [ ] M4 Hardening and handover
## Verification status
Nothing run yet (14 Nov 2026).
## Known issues & blockers
- Vitamin D, Free T3, urea and HbA1c unit conversions are not seeded (unverified); see docs/OPEN_QUESTIONS.md.
- Not pushed to GitHub; no remote exists yet. CI workflow will be written but cannot run until the owner creates a repository (NEEDS_FROM_OWNER.md §3).
## See also: docs/DECISIONS.md, NEEDS_FROM_OWNER.md, docs/OPEN_QUESTIONS.md
