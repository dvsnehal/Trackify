---
name: release-checklist
description: Pre-merge and pre-deploy checks for Report Tracker. Use when asked to "release", "merge to main", "deploy", "is this ready", or at the end of a milestone.
---

# Release checklist

Run every step. Report failures with their output; do not summarise a failure as a pass.

## 1. Checks

```
npm run typecheck
npm run lint
npm test
npx supabase start
npm run test:rls
npm run build
set -a && . ./.env.local && set +a && node scripts/check-bundle.mjs
npm run test:e2e          # needs `npm run dev` in another terminal
npm run eval -- --mock
npm audit --omit=dev
```

If the database schema changed: `npm run db:types` and commit the result. CI fails when the generated types are stale.

## 2. Safety review of the diff

- Any new table: RLS enabled, per-operation policies, a cross-tenant test in `supabase/tests/rls.test.sql`, and grants reviewed in a migration (new functions are not executable by clients by default).
- Any new read of results: goes through `lib/supabase/confirmed.ts`. `lib/supabase/confirmed.test.ts` fails otherwise.
- Any new user-facing text about a result: only "within / above / below the range printed on your report", "up from", "down from". No judgement, no advice, no condition names.
- Any new AI call: inside `lib/ai/aiService.ts`, behind consent and a rate limit, with a zod schema, and its input redacted.
- Any new log line: through `lib/security/log.ts`.
- Any new use of the service-role client: justified in a comment and listed in `docs/SECURITY.md`.
- Any new server action or route: authenticates through `getContext()`, validates input with zod.

## 3. Screens

`node scripts/demo.mjs` refreshes `docs/screenshots/app/` at 360 px and 1280 px. Look at them. Check there is no sideways scroll, one yellow button per screen, and nothing below 15 px.

## 4. Merge

Work happens on `build/v1`. Merge to `main` only when everything above passes, and CI is green if a GitHub remote exists.

```
git checkout main && git merge --ff-only build/v1 && git checkout build/v1
```

## 5. Deploy

Never create accounts, sign in, or enable billing on the owner's behalf. Deploy only if the Vercel CLI is already signed in to the owner's account. Before the first deployment with anyone outside the family, `docs/PRODUCTION.md` sections 1 to 4 must be done.

Update `PROGRESS.md` with what was run and the results.
