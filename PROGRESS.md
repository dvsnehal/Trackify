# Progress
Last updated: 11 Dec 2026 IST · Last commit: see `git log -1`
## Current milestone: DONE
## Next action
For the owner, in this order:
1. Run it: follow README.md ("Start it"), sign in as `owner@example.test`, and add `fixtures/synthetic/S01.pdf` to `S05.pdf`.
2. Read the warning at the top of NEEDS_FROM_OWNER.md before using a free Gemini key with real reports.
3. Gemini key added and synthetic eval done (below). Next: `npm run eval -- --private` with your mother's PDFs in `fixtures/private/`, and compare with the numbers below.
4. Create a private GitHub repository and push, so CI runs for the first time (NEEDS_FROM_OWNER.md section 3).
5. Before anyone outside the family uses it: docs/PRODUCTION.md.

Trend dashboard shipped 11 Dec 2026 (trend cards, sort chips, fitted axes, thresholds, time window, unit-mismatch note, doctor-sheet mini charts, "Last time" on Confirm). Not verified: a real phone, print on paper.

Panel review (11 Dec 2026): everything buildable is done (see "Panel plan" below). Waiting on the owner / a clinician for: photo intake (item 11), the consent wording and sensitive-test list (M6), the critical-value list (M5). See NEEDS_FROM_OWNER.md section 6.

For a future Claude session: the Panel plan's only open item is 11 (photo intake), blocked on an owner decision. New work starts from a request. Use the project skills in `.claude/skills/` (add-lab-test, run-extraction-eval, release-checklist).
## Panel plan (from the panel decisions, 11 Dec 2026)
- [x] 0. P0: IDs / personal data in lab_name: cleanLabName at extraction + repair migration
- [x] 1. Subtitle (M1): TAGLINE in lib/strings.ts, sign-in, metadata, manifest
- [x] 2. Today / Results / Doctor sheet navigation, bottom bar on mobile, redirects (M8)
- [x] 3. "What else changed around this time" (M3): test detail page, aroundThisTime in lib/domain/trends.ts
- [x] 4. Panels by default ("By panel" = test category), singles and qualitative collapsed
- [x] 5. Loading skeletons (profile-level loading.tsx)
- [x] 6. Recheck dates set by doctor/user (M4): recheck_plans table + RLS tests, prompt after save, Needs you within 14 days, "N months ago"
- [x] 7. Confirm: PDF side by side (lg+), type-ahead test matching (aliases work); confidence highlighting already existed (attention rows first). Not seen in a real browser: headless has no PDF viewer
- [x] 8. Critical values (M5): mechanism + Confirm red card + server-side acknowledgement; list EMPTY until a clinician reviews. Deferred: Today card, caregiver alert
- [x] 9. Patient consent (M6): one-time /allow link (no account), steward attestation, pause; other caregivers see nothing until then (RLS); sensitive-test flag hides whole reports from non-stewards. Consent copy is DRAFT and the sensitive list is EMPTY until a clinician supplies them
- [x] 10. Example space "Meena (example)" (M7) — /example, read-only, from synthetic fixtures; link only on an empty Today
- [ ] 11. Photo intake
- [x] 12. Structured medicines, pending nudges, expiring doctor-sheet link / QR
  - [x] Pending nudges: count beside each person in the switcher, "waiting N days" on Today, app-icon badge (PWA)
  - [x] Expiring doctor link: 24 h read-only snapshot at /d/<token>, stoppable, audited. No QR (would need a new dependency)
  - [x] Structured medicines: name + dose (as typed) on timeline notes; current list on the timeline and the doctor sheet; in the export
## In progress (partial work)
None.
## Milestones
- [x] M1 Foundation and design system (design direction: Gauge, chosen 14 Nov 2026)
- [x] M2 Upload, extraction, confirm
- [x] M3 Insights, family and data rights
- [x] M4 Hardening and handover
  - [x] Independent security + medical-safety review: 32 findings, fixes in docs/SECURITY.md ("Review findings")
  - [x] axe on every screen the e2e visits; Lighthouse mobile on the sign-in page
  - [x] Production build, client-bundle check, dependency audit
  - [x] README, SECURITY, PRIVACY, PRODUCTION, RUNBOOK, DESIGN, DECISIONS, OPEN_QUESTIONS
  - [x] Project skills: add-lab-test, run-extraction-eval, release-checklist (written by hand in the standard format; the skill-creator tool was not used)
  - [ ] Deploy to Vercel: NOT done (CLI not installed or signed in; steps in NEEDS_FROM_OWNER.md)
  - [x] Eval on the real provider: synthetic fixtures only, 11 Dec 2026 (see Verification status). Private PDFs not yet run.
## Verification status
All run on this machine on 14 Nov 2026, after the review fixes:

| Check | Result |
|---|---|
| `npm run typecheck` | clean |
| `npm run lint` | clean |
| `npm test` | 155 / 155 (12 Dec 2026, after panel item 12) |
| `npm run test:rls` | 123 / 123 (11 Dec 2026: + recheck plans, patient consent, doctor links) |
| `npm run test:e2e` | 6 / 6 (12 Dec 2026, after panel item 12; adds patient consent, doctor link, medicines) at a 360 px mobile viewport (onboarding; upload → confirm with edit, delete, duplicate, scanned, manual entry; share target; full journey with chart marker, one-page A4 doctor sheet, caregiver invite, export ZIP contents, profile and account deletion with storage emptied) |
| axe (WCAG 2.1 A/AA) | 0 violations on every screen the e2e visits |
| `npm run build` + bundle check | builds; no AI or service-role strings in the client bundle |
| Production headers | CSP with nonce, X-Frame-Options, HSTS, no-store present; `/dev/*` returns 404 |
| Lighthouse mobile, `/sign-in` only | performance 100, accessibility 100, best practices 100 (SEO is low on purpose: the app asks not to be indexed) |
| `npm audit --omit=dev` | 0 vulnerabilities. With dev tools included: 7 moderate, not fixed. |
| Eval, mock provider | value 95.8% · unit 95.8% · mapping 95.8% · range 95.8% · flag 95.8% · dates 100% over 120 expected results in 12 synthetic text PDFs; 0 grounding failures; 0 values lost to redaction. The 5 misses are test names that wrap onto two lines. |
| Eval, **gemini / gemini-3.5-flash-lite**, 11 Dec 2026 | value 100% · unit 100% · mapping 100% · range 100% · flag 100% · dates and lab 100% over the 70 results in the 9 reports that returned; 0 grounding failures; 0 values lost to redaction; 2 names needed the AI mapper. The other 3 reports (S01, S04, S07) failed with Google 503 "high demand" after one retry; each has passed at 100% in another run that day (S07 alone: 37/37). |

The mock provider is a small rule-based reader, not an AI model. Its numbers say nothing about Gemini or about real lab PDFs.

One e2e run failed on its first test right after a cold start of the dev server and passed on the next two runs. Treated as a timing flake, not investigated further.

## What works
- Sign in by emailed code; invite-only, enforced in the database.
- Consent before first use; withdraw in Settings.
- Several people per account, a profile switcher, text size setting, installable web app with an offline page.
- Add a PDF (up to 10 MB, 30 pages); friendly errors for non-PDF, oversized, unreadable, duplicate and scanned files.
- Values are read, checked against the PDF text, and shown on a Confirm screen. Rows that need a look are pinned first and must be corrected, ticked or deleted before saving. Manual entry when reading fails.
- Results home grouped by position against each report's own range; per-test trend chart with the range band, note markers and a values table; side-by-side table on desktop.
- Timeline of reports and the user's notes; plain-language summary from confirmed values.
- Caregiver invitation by link; doctor visit sheet that prints on one A4 page; export of everything as a ZIP; permanent delete of a report, a person, or the account.

## Go / no-go for wider use
**Go** for the owner's family on their own computer with the built-in reader.

**No-go** for anyone else until:
1. An AI provider plan that excludes training on user data (docs/PRODUCTION.md §1).
2. A lawyer has reviewed the NEEDS LEGAL REVIEW items (docs/PRIVACY.md).
3. CI has run green on GitHub, and a second security review has been done after the fixes.
4. The eval reaches ≥ 95% on the real provider and on real reports.
5. A clinician has reviewed the 80 test descriptions.

## Known issues & blockers
- **Free Gemini tier and real reports:** Google's free-tier terms say not to submit personal information and allow human review. See NEEDS_FROM_OWNER.md.
- **Not verified:** real-model extraction accuracy; share-from-WhatsApp on a real Android phone; iPhone; 200% zoom; screen readers; encrypted-PDF rejection (no encrypted fixture); CI; any cloud deployment; Lighthouse on signed-in pages.
- **Scanned or photographed reports** are not read (manual entry only).
- **Redaction is best-effort.** Names with no title and no label, and free-text addresses, can get through. Test names and values are always sent to the AI provider.
- **Unit conversions not seeded** (unverified): Vitamin D, Free T3, urea, HbA1c, VLDL in SI units. Such results are kept as printed, flagged, and left off charts. See docs/OPEN_QUESTIONS.md.
- **A newly invited caregiver** must accept the consent screen first and then open the invitation link again.
- **Summaries** use the fixed template unless a real AI key is set; AI wording is kept only if it passes the check.
- **The viewer role** exists in the database but has no screen to assign it.
- **Accepted review items** are listed in docs/SECURITY.md.
- **Display unit** is the dictionary's canonical unit, not "the unit this user's labs use most" (docs/DECISIONS.md).
- **Not used as the spec asked:** the deep-research skill for the DPDP review (plain web searches instead), the skill-creator tool, `/security-review` (one independent subagent review instead), Radix/shadcn components (native elements instead).
- The dev server can serve a stale stylesheet after `app/globals.css` changes: stop it, delete `.next`, start again.

## Top 5 next steps
1. Decide on the AI provider for real reports, then run the eval on real PDFs.
2. Push to GitHub and get CI green.
3. Test on a real Android phone (install, share from WhatsApp) and an iPhone.
4. Have a doctor review the test descriptions and the open questions; verify the missing unit conversions.
5. Legal review, then docs/PRODUCTION.md.

## See also: docs/DECISIONS.md, NEEDS_FROM_OWNER.md, docs/OPEN_QUESTIONS.md
