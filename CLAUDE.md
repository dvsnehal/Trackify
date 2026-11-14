# Report Tracker (India) — web app v1

Mobile-first PWA: upload lab report PDFs, confirm extracted values, see trends. Full spec: `BUILD_PROMPT.md` (re-read only the sections relevant to the current task). Plan: `docs/PLAN.md`. State: `PROGRESS.md`.

## Stack
Next.js 16 (App Router, `proxy.ts` not `middleware.ts`, `cacheComponents` off) · TypeScript strict · Tailwind 4 · Supabase (Postgres, Auth, Storage) via `@supabase/ssr` · Gemini behind `lib/ai/aiService.ts` (mock provider when `AI_API_KEY` is unset) · zod · Recharts · Vitest · Playwright · pgTAP.

Next.js 16 differs from older versions: read the relevant guide in `node_modules/next/dist/docs/` before using an unfamiliar API.

## Commands
| | |
|---|---|
| `npm run dev` | app on http://127.0.0.1:3000 (needs `npx supabase start`) |
| `npm run typecheck` · `npm run lint` · `npm test` | quick checks |
| `npm run db:reset` | re-apply all migrations + seed to the LOCAL database |
| `npm run db:types` | regenerate `lib/supabase/database.types.ts` |
| `npm run test:rls` | pgTAP tests in `supabase/tests/` |
| `npm run test:e2e` | Playwright (mobile viewport) |
| `npm run eval` | extraction eval (`-- --mock` for the mock provider) |

Local mail (sign-in codes): http://127.0.0.1:54324. Studio: http://127.0.0.1:54323. `npm run test:e2e` and `node scripts/demo.mjs` need `npm run dev` running. After editing `app/globals.css`, restart the dev server (delete `.next`) if styles look stale.

Project skills: `.claude/skills/add-lab-test`, `run-extraction-eval`, `release-checklist`.

## Folder map
`app/` routes (`(auth)`, `(app)`, `api`, `dev`) · `components/` · `lib/ai` (only place that talks to an AI provider) · `lib/pdf` · `lib/normalize` · `lib/domain` (pure) · `lib/supabase` · `lib/security` · `lib/strings.ts` (all UI copy) · `supabase/migrations` · `supabase/tests` · `fixtures/synthetic` (committed) · `fixtures/private` (gitignored, never touch contents) · `scripts/` · `docs/`.

## Non-negotiable rules

### Zero spend (§1A)
- Spend nothing. No purchases, trials, upgrades, payment details, or billable resources. Free tiers and free, open-source libraries and fonts only.
- Never create accounts or sign in on the owner's behalf. Use a cloud service only if the owner already put the key in `.env.local` or already logged in to its CLI.
- Everything must run locally with no keys: local Supabase, mock AI provider, local mail viewer.
- Real Gemini calls only for the eval and occasional smoke tests, in small batches with backoff. Cache every AI result.
- Deploy to Vercel only if the Vercel CLI is already authenticated on a free Hobby account.

### Medical safety (§5)
1. No diagnosis, no condition names inferred from values, no risk scores, no medication, dose, diet, or lifestyle advice, no "you should".
2. Neutral, descriptive language only: "higher / lower / within / above / below the report's range". Never "deficient", "dangerous", "normal for you", "improving".
3. Reference ranges come from the report itself. Never substitute a "standard" range. No range on the report means show none.
4. Summaries are built from deterministic facts computed in code. AI only phrases them; a post-check (numbers not in facts, banned phrases, length) falls back to a template.
5. The disclaimer appears in the footer and on every summary and doctor sheet: "This app organises your lab reports. It is not medical advice. Always discuss your results with a qualified doctor."
6. Doctor-visit questions come from a fixed, reviewed list in code. Never AI-generated.
7. No chatbots or free-form "ask about my results".
8. Unconfirmed values never appear in charts, summaries, exports labelled as confirmed, or the doctor sheet. Read confirmed data only through the `confirmed_results` view.
9. Never invent medical facts. Unit conversion factors only from the cited table in `supabase/migrations/*_dictionary.sql`. Unsure → leave it out and add to `docs/OPEN_QUESTIONS.md`.

### Security and privacy (§6)
- All report content is sensitive personal data (DPDP Act 2023).
- RLS on every table, no exceptions, per-operation policies, with automated cross-tenant tests. Access flows `auth.uid()` → `organization_members` → `organizations` → `profiles` → data.
- `service_role` only in server code that truly needs it (rate limiter, shared alias cache, summary text, account deletion). Never in the browser, never for user-initiated reads.
- Private storage bucket only; signed URLs ≤ 5 minutes.
- No health data in logs, errors, analytics, or AI telemetry. Use `lib/security/log.ts`.
- AI keys server-only. Only `lib/ai/aiService.ts` may call a provider.
- zod at every boundary. Never `dangerouslySetInnerHTML` with user or AI content.
- `audit_log` row for sensitive actions; never store values in it.
- The database enforces integrity, not just the app: only `confirm_report()` can confirm, confirmed reports are frozen, clients cannot write summaries. Keep it that way when adding tables.
- Hard gate: while `AI_PROVIDER_DATA_TRAINING=possible`, `ALLOW_NON_FAMILY_SIGNUPS` must stay `false` (sign-up is allow-list / invite only, enforced by a database trigger).
- Real reports live only in `fixtures/private/` or the running app. Never in commits, issues, docs, snapshots, or logs.
- Never run destructive commands against any cloud database. Never delete or overwrite anything outside this repo.

## Resume protocol (§1B) — start of every session

**`PROGRESS.md` (repo root) is the single source of truth for state.**

**Rules:**
1. **Treat every task boundary as a possible stop point.** Break each milestone into tasks of roughly 15–45 minutes. After each task: verify it, update `PROGRESS.md` (especially *Next action*), and **commit code + PROGRESS.md together** with a conventional commit message.
2. **Never leave important work uncommitted.** If you must stop mid-task, commit with a `wip:` prefix and describe exactly what's left in *In progress*.
3. **Start of every session:**
   1. read `PROGRESS.md`
   2. run `git status` and `git log --oneline -10`
   3. if there are uncommitted changes, inspect them and either finish or commit them as `wip:`
   4. run the quick checks (typecheck + unit tests) to confirm the state
   5. if *Current milestone* says `WAITING: design approval`, check `docs/DECISIONS.md` for the owner's choice. If it's not recorded yet, show the design options again and ask (Section 9). If it is recorded, continue.
   6. otherwise continue from *Next action*

   Do **not** restart, re-plan, or redo completed tasks. Re-read only the sections of `BUILD_PROMPT.md` relevant to the current task, not the whole file.
4. **Branching:** work on one branch, `build/v1`. Merge to `main` at the end of each milestone only when CI is green. This keeps resuming simple.
5. **Spend your usage efficiently:**
   - Don't read large files in full when a search or a range will do.
   - Run tests with concise reporters and summarise their output.
   - Avoid regenerating large files that haven't changed.
   - Use subagents only where Section 10 says to (independent reviews, broad searches).
   - Prefer finishing and committing one task over starting several.
6. When everything is done, set *Current milestone* to `DONE`, and make *Next action* say what the owner should do next.

## Working style
Decide, record in `docs/DECISIONS.md` (one line: decision, reason, how to reverse), continue. Anything only the owner can do goes in `NEEDS_FROM_OWNER.md`. The only stop is the Design Approval Gate (§9).
