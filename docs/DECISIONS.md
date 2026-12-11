# Decisions

One line each: decision — reason — how to reverse. Newest at the bottom.

## Verified external facts (checked 14 Nov 2026)

| Fact | Value | Source |
|---|---|---|
| Next.js latest stable | 16.4.6. Middleware file is now `proxy.ts`. | npm registry; `node_modules/next/dist/docs/01-app/01-getting-started/16-proxy.md` |
| Gemini stable Flash model IDs | `gemini-3.8-flash`, `gemini-3.6-flash`, `gemini-3.5-flash-lite`, `gemini-3.1-flash-lite`. `gemini-2.5-flash` is deprecated and reroutes on 1 Dec 2026. | https://aistudio.google.com/docs/models |
| Gemini free-tier rate limits | Not published per model any more; shown per project in Google AI Studio. Treat as small and unknown. | https://aistudio.google.com/docs/rate-limits |
| Gemini free-tier data use | Unpaid services: Google uses submitted content and responses to improve its products, and human reviewers may read it. The terms say not to submit sensitive or personal information to unpaid services. Paid services: prompts and responses are not used to improve products. Terms effective 23 Mar 2026. | https://aistudio.google.com/docs/terms |
| Gemini terms, other limits | No use "in clinical practice, to provide medical advice"; API clients must not be directed at under-18s. | same |
| Vercel Hobby function duration | 300 s with Fluid compute (default). | https://vercel.com/docs/functions/limitations |
| Vercel function body size | 4.5 MB request and response, not configurable. | https://vercel.com/docs/errors/FUNCTION_PAYLOAD_TOO_LARGE |
| Supabase free plan | 500 MB database, 1 GB file storage, 2 active projects, paused after 1 week of inactivity. | https://supabase.com/pricing |
| DPDP Rules 2025 | Notified 13–14 Nov 2025, three stages: 14 Nov 2025 (Board, definitions), 14 Nov 2026 (consent-manager registration), 14 May 2027 (main obligations: consent, breach reporting, children's data). Details and legal-review flags in `docs/PRIVACY.md`. | https://www.azbpartners.com/bank/update-indias-digital-personal-data-protection-framework-comes-into-effect/ and other law-firm summaries; the official MeitY text was not read directly |

## Decisions

- **`AI_MODEL` defaults to `gemini-3.5-flash-lite`** — a stable ID, and Flash-Lite has historically had the most generous free quota; the actual free quota could not be verified. Reverse: change `AI_MODEL` in `.env.local` (e.g. `gemini-3.8-flash` if the eval shows better accuracy).
- **`cacheComponents` and `partialPrefetching` turned off in `next.config.ts`** — every page is per-user health data that must never be cached, and the nonce-based CSP needs dynamic rendering. Reverse: re-enable and add Suspense boundaries.
- **In-app upload goes browser → Supabase Storage directly, then the server validates** (§4.3 says the server stores the file) — Vercel's 4.5 MB body limit is below the spec's 10 MB. An invalid file exists in the private bucket for a few seconds before the server deletes it. Reverse: use a multipart route handler and lower the cap to 4 MB.
- **Share-target uploads are limited to 4 MB** — they must pass through our origin, so the 4.5 MB limit applies. Larger files get a "use Add report" message. Reverse: not possible on Vercel without a paid blob store.
- **Sign-up gate is a database trigger on `auth.users` plus the env flag** — the anon key is public, so an app-only check could be bypassed. Opening sign-ups = `update app_settings set open_signups = true` and `ALLOW_NON_FAMILY_SIGNUPS=true`; config refuses to boot if the env flag is true while `AI_PROVIDER_DATA_TRAINING=possible`.
- **Email sign-in uses a 6-digit code (with the magic link as an alternative in the same email)** — a link opens in the browser, not the installed PWA; a code works in both. Reverse: remove the code field.
- **Caregiver invites are copy/share links bound to the invited email, not emails sent by the app** — no free transactional email provider needed. Reverse: add an email provider (see `docs/PRODUCTION.md`).
- **A caregiver joins the owner's organisation and sees all its profiles** — per-profile sharing is not in the v1 data model. Reverse: add a `profile_members` table.
- **Dictionary data ships as a migration, not `supabase/seed/`** — production needs the dictionary and seeds only run locally. `supabase/seed.sql` holds only the local sign-up allow-list.
- **Canonical unit = the unit Indian labs conventionally print (mg/dL, g/dL, ng/mL …); values are displayed in it** — simpler than computing "the unit this user's labs most often use" per user, and gives the same result for Indian reports. The raw value and unit are always kept. Reverse: add a per-profile display-unit choice.
- **Unit conversions seeded only where the factor was verified** against the Labcorp SI conversion table or is pure unit arithmetic. Vitamin D (ng/mL ↔ nmol/L), Free T3, urea (as opposed to BUN), and HbA1c (% ↔ mmol/mol) could not be verified from a readable source and are in `docs/OPEN_QUESTIONS.md`; results in those units are kept raw and flagged.
- **`@types/node` raised to ^26** — Vitest 5 requires it as a peer; local Node is 26.
- **Commits use the GitHub no-reply address** — keeps the owner's personal email out of git history.
- **Design direction: B · Gauge, with C's side-by-side table on the desktop home and test detail pages** — owner answered "You pick" at the Design Approval Gate on 14 Nov 2026, which selects the recommendation in `docs/DESIGN_OPTIONS.md`. Reverse: the three direction pages are in git at commit `07d0354`.
- **Native HTML elements (`<dialog>`, `<details>`, `<select>`, `<input type="date">`) instead of Radix/shadcn components** — they are accessible by default, need no JavaScript, and add no dependency; §3 names Radix/shadcn as the kind of primitive, not a requirement. Reverse: add `@radix-ui/react-*` for any component that outgrows the native element.
- **Gemini adapter uses the Interactions API with `store: false`, and sends a loosened JSON schema** — `generateContent` returned 404 for a key created Dec 2026; the full schema was rejected as "too many states" (maxItems, pattern, minimum, maximum are dropped; zod still enforces them); `store: false` keeps report text off Google's side. HTTP 503 maps to a new retryable `overloaded` code. Reverse: `git show` the commit that changed `lib/ai/providers/gemini.ts`.
- **Trend dashboard (11 Dec 2026): y-axis includes a printed range edge only when it is within one data-span of the values** — fitting to data + the whole range (Vitamin D 11–26 vs 30–100) still flattened the line; the far edge is stated in text and the band runs off the chart. Reverse: drop the `reach` check in `yDomain` (lib/domain/trends.ts).
- **Mini trend charts on dashboard cards and the doctor sheet are server-rendered SVG (the doctor sheet's existing sparkline, extended), not Recharts** — no client JS for a dozen cards, and print never waits on a chart library's layout. The detail page keeps Recharts `TrendChart`. Reverse: render `TrendChart` in a compact mode in `components/results.tsx`.
- **A changed printed range is shown per point in the detail chart's tooltip, not as per-segment bands** — the spec allowed either; the tooltip is smaller and the table already lists each report's range. Reverse: draw one `ReferenceArea` per consecutive point pair in `components/trend-chart.tsx`.
- **"By group" sort uses `test_definitions.category`** — the dictionary already has it, so no taxonomy was invented.
- **Today / Results / Doctor sheet (panel M8)** — Today = Needs you + summary + 3 biggest changes; Results = trend grid with Trends/Timeline views; /p/:id/timeline redirects (307) to /p/:id/results/timeline. Bottom bar under 768px. Reverse: move results/page.tsx back to the profile root.
- **Recheck plans (panel M4)** — new table recheck_plans (set_by doctor|me, check constraint), RLS like treatment_events, pgTAP in supabase/tests/recheck.test.sql. A plan joins "Needs you" 14 days before its date; the 14 days is display only, never a suggested interval. Reverse: drop the table and app/actions/rechecks.ts.
- **Critical values (panel M5): mechanism only, empty list** — isCritical ignores any list without a named reviewer and date; Confirm shows the red card and the server refuses to save without "I have seen this". The Today card and opt-in caregiver alert are deferred until a reviewed list exists (nothing could show, and the alert needs a mail channel). Reverse: delete lib/domain/critical.ts and its two call sites.
