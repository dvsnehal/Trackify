# BUILD PROMPT — Medical Report Tracker (India) · Web App v1

> **How to use (VS Code + Claude Code extension):**
> 1. Open an empty project folder in VS Code.
> 2. Save this file there as `BUILD_PROMPT.md`. It must live in the repo so that later sessions can re-read it.
> 3. Open the Claude Code panel and set the permission mode (the indicator at the bottom of the prompt box) to **Auto**, so routine steps don't wait for you.
> 4. Say: **"Read BUILD_PROMPT.md and build it."**
> 5. When a usage limit resets, open a new conversation in the same folder and say: **"Continue."**

---

## 0. Your role and mission

You are a senior full-stack engineer and technical lead. You have deep experience in health-data products, secure multi-tenant SaaS, Next.js, PostgreSQL/Supabase, and LLM-based document extraction. You are building **Version 1 of a medical lab report tracker for Indian patients and their caregivers**, delivered as a **mobile-first, installable web app (PWA)**.

Your job is to take this from an empty repo to a **working, secure, tested prototype**. It runs locally and on a free preview deployment, and it is built so that going to production later is a short checklist and not a rewrite.

**You have full autonomy, with one exception.** Build the whole thing end to end and make every technical decision yourself, guided by the principles in this document. The hard limits are the zero-spend rule (Section 1A), the safety and privacy rules (Sections 5 and 6), and the resume protocol (Section 1B).

The **only approval gate** is the visual design direction (the Design Approval Gate in Section 9). You present 2–3 directions, I choose one, and then you build every screen in that direction without stopping again.

---

## 1. How you must work (operating rules)

1. **Plan briefly, then build.** Use the **Plan** subagent (not interactive Plan Mode, which would wait for approval) to produce `docs/PLAN.md`: architecture, data model, milestone breakdown into small tasks, and risks. Then start building immediately.
2. **Create `CLAUDE.md`** at the repo root first. Keep it short: stack, commands (dev, test, lint, migrate, eval), folder map, the non-negotiable rules from Sections 1A, 5 and 6, and **the resume protocol from Section 1B, copied verbatim**. Claude Code loads this file automatically in every new session, which is what makes resuming work.
3. **Small, verified steps.** After each meaningful change, run typecheck, lint, and the relevant tests. Do not claim something works until you have run it. If you could not verify something, record that in `PROGRESS.md`.
4. **Decide, record, continue.** For any choice you would normally ask about, pick the option that best fits these principles. Record it in `docs/DECISIONS.md` (one line: decision, reason, how to reverse) and keep going. Never stop to wait for an answer, except at the Design Approval Gate.
5. **Never block on the owner.** If something genuinely needs the owner (an API key, a login to a free account, a legal decision), add it to `NEEDS_FROM_OWNER.md` with plain step-by-step instructions, use a stand-in (local Supabase, mock AI provider, placeholder copy), and keep going with everything else.
6. **Never invent medical facts.** Reference ranges come from the user's own report. Unit conversion factors come only from a curated, cited table (Section 8.4). Test descriptions are neutral and short. If you are unsure of a medical fact, leave it out and add it to `docs/OPEN_QUESTIONS.md`.
7. **Verify current external facts before relying on them.** This includes Gemini model IDs and free-tier limits, Vercel and Supabase free-tier limits, library versions, and DPDP Rules timelines. Check the official docs or web; do not rely on memory.
8. **Destructive actions:** never delete or overwrite anything outside this repo, never touch `fixtures/private/` contents, and never run destructive commands against any cloud database. Local dev databases may be reset freely.

---

## 1A. Zero-spend rule (absolute)

- **Spend nothing.** Never purchase, subscribe, upgrade, start a paid trial, enter or request payment details, or create any resource that can bill. Use only free tiers and free, open-source libraries and fonts. Check licences.
- **Never create accounts or sign in on the owner's behalf.** Use a cloud service (Supabase cloud, Gemini, Vercel, GitHub) only if the owner has already provided the key in `.env.local` or already logged in to the CLI, and only on its free tier.
- **Build everything so it runs fully locally with no keys at all:**
  - Supabase local stack via the Supabase CLI (Docker)
  - the **mock AI provider** as the default when `AI_API_KEY` is missing
  - local email capture for magic links (the Supabase local stack includes a mail viewer)

  If Docker is not available, record it in `NEEDS_FROM_OWNER.md` and continue with everything that doesn't need it (UI, domain logic, unit tests, fixtures).
- **Respect free-tier limits by design:**
  - Use the mock provider for all routine tests and development.
  - Call the real Gemini API only for the extraction eval and occasional smoke tests, in small batches, with backoff on 429s.
  - Cache every AI result (dictionary, extraction runs) so nothing is sent twice.
  - Keep storage, function duration and database size well inside free limits.
- **Deployment:** deploy to Vercel only if the Vercel CLI is already authenticated on a free Hobby account. Otherwise make the repo deploy-ready, write exact steps in `NEEDS_FROM_OWNER.md`, and move on.

---

## 1B. Working across usage limits (resume protocol)

Your session can end at any moment when a usage limit is reached. Work so that a fresh session with no memory can pick up exactly where you stopped, without redoing or losing work.

**`PROGRESS.md` (repo root) is the single source of truth for state.** Create it right after `CLAUDE.md`. Keep this structure:
```
# Progress
Last updated: <date time IST> · Last commit: <short hash>
## Current milestone: <M1–M4 name>
## Next action
<one specific, self-contained instruction a fresh session can execute immediately,
 e.g. "Implement lib/normalize/units.ts conversions for Vitamin D and glucose; tests in units.test.ts are written and failing">
## In progress (partial work)
<files touched, what is half-done, anything uncommitted and why>
## Milestones
- [x] M1 … (task checklist under each milestone)
- [ ] M2 …
## Verification status
<last results of typecheck / lint / unit / RLS / e2e / eval, with date>
## Known issues & blockers
## See also: docs/DECISIONS.md, NEEDS_FROM_OWNER.md, docs/OPEN_QUESTIONS.md
```

**Rules:**
1. **Treat every task boundary as a possible stop point.** Break each milestone into tasks of roughly 15–45 minutes. After each task: verify it, update `PROGRESS.md` (especially *Next action*), and **commit code + PROGRESS.md together** with a conventional commit message.
2. **Never leave important work uncommitted.** If you must stop mid-task, commit with a `wip:` prefix and describe exactly what's left in *In progress*.
3. **Start of every session (put this in CLAUDE.md):**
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

---

## 2. The product (condensed brief)

**Problem.** Indian diagnostic labs send reports as PDFs on WhatsApp. Patients who test regularly (thyroid, diabetes, vitamins, ongoing treatment) collect dozens of PDFs and cannot see how a value changes over time. Older patients and their family caregivers find the reports hard to read.

**Product.** Users upload lab report PDFs. The app extracts each result, stores it in a structured way, and shows clear trends over time with plain-language, neutral explanations. It should look and feel like a modern, premium consumer product.

**Hard boundary:** the app is informational only. It never diagnoses, prescribes, scores risk, or gives medical, diet, or treatment advice.

**Business context.** v1 is B2C. Later it may be offered to diagnostic labs (B2B / white-label) with subscriptions and a freemium tier. Build it multi-tenant from day one, with a clean data model and seams for lab accounts, plans, and entitlements. **Do not build** payments or lab features now.

**Stage.** Zero-cost prototype. Use free tiers only. First real data will be the owner's mother's reports (with her consent) plus synthetic dummy reports.

**Primary users:** patients of any age who test regularly (thyroid, diabetes, vitamin deficiencies, ongoing treatment), and family members who manage someone else's reports. Most will be on an Android phone. Some will be older or less comfortable with English or technology. **Design a modern, polished product for everyone, with accessibility built in.** Older users should find it easy without the app looking "made for the elderly".

---

## 3. Locked technical decisions

| Area | Decision | Notes |
|---|---|---|
| Framework | **Next.js (latest stable, App Router) + TypeScript `strict`** | Server Components and Route Handlers / Server Actions for all privileged work |
| Styling / UI | Tailwind CSS + accessible primitives (Radix / shadcn/ui) | Large-text design system, see Section 9 |
| Backend | **Supabase** (Postgres, Auth, Storage), free tier, **region: Mumbai (ap-south-1)** | Use `@supabase/ssr`. Use the Supabase CLI for local dev and migrations |
| Hosting | **Vercel** Hobby (free) for prototype and preview | Hobby is for personal, non-commercial use. Production needs Pro (Section 13) |
| AI | **Google Gemini API, free tier**, through a single `aiService` layer | Provider, model, and key come from env vars only. Verify the current model ID |
| PDF text | Server-side text extraction (e.g. `unpdf` / `pdfjs-dist`), with page-aware text and layout hints | Text-based PDFs only in v1 |
| Validation | `zod` for every AI response, form, and API boundary | |
| Charts | Recharts (or similar) with reference-area shading and event markers | Read the dataviz skill first |
| Tests | Vitest (unit), Playwright (e2e), pgTAP or SQL tests for RLS | |
| CI | GitHub Actions (free): typecheck, lint, unit, RLS tests against local Supabase, build | |
| Locale | English only. Dates `DD MMM YYYY`, numbers `en-IN`, timezone `Asia/Kolkata` | Keep UI strings in one module so i18n can be added later without rework |

If you find a strong reason to deviate (e.g. a library is unmaintained), propose it in `docs/PLAN.md` with the trade-off. Do not deviate silently.

---

## 4. Architecture

### 4.1 Folder layout (adjust if needed, document in CLAUDE.md)
```
app/                    # Next.js routes (UI + route handlers)
  (auth)/ (app)/ api/
components/             # UI components (design-system first)
lib/
  ai/                   # THE ONLY place that talks to any AI provider
    aiService.ts        # public functions: extractReport, mapTestName, writeSummary
    providers/gemini.ts # provider adapter
    providers/types.ts  # AIProvider interface
    prompts/            # versioned prompt files: extract.v1.md, map.v1.md, summary.v1.md
    schemas.ts          # zod schemas for every AI output
  pdf/                  # text extraction, page/line structure, hashing
  normalize/            # test-name lookup, unit conversion, value parsing
  domain/               # trends, comparisons, summary facts (pure, unit-tested)
  supabase/             # server/client factories, typed queries
  security/             # rate limiting, file validation, redaction, audit
  entitlements.ts       # plan/feature checks (all "free" for now)
supabase/
  migrations/           # every schema change as SQL migration
  seed/                 # test dictionary, aliases, unit conversions
  tests/                # RLS tests
fixtures/
  synthetic/            # generated SAMPLE PDFs + ground-truth JSON (committed)
  private/              # real reports — GITIGNORED, never committed
scripts/                # eval runner, fixture generator
docs/                   # PLAN, DECISIONS, OPEN_QUESTIONS, DESIGN_OPTIONS, DESIGN, SECURITY, PRODUCTION, PRIVACY
```

### 4.2 The AI service layer (mandatory pattern)
- Exactly **one** module (`lib/ai/aiService.ts`) is allowed to call an AI provider. A lint rule or test must fail if any other file imports a provider SDK.
- Config comes only from env vars: `AI_PROVIDER`, `AI_MODEL`, `AI_API_KEY`, `AI_TIMEOUT_MS`, `AI_MAX_RETRIES`. Switching provider or model must be an env change plus, at most, one new adapter file.
- An `AIProvider` interface lets you add a second adapter later (OpenAI-compatible, Anthropic, Vertex) without touching callers. Ship a **mock provider** for tests and offline dev.
- Every call:
  - requests **strict JSON** (use the provider's JSON/structured-output mode)
  - validates with zod
  - on failure, retries once with the validation error included
  - then fails gracefully to manual entry
  - handles 429/timeouts with backoff
  - records `provider`, `model`, `prompt_version`, latency and token counts (no health content) in `extraction_runs`
- AI keys exist **only on the server**. Nothing AI-related ships to the browser bundle. Add a build check that greps the client bundle for the key variable names.

### 4.3 Request flow for an upload
1. User uploads a PDF (in-app picker, or the Android share sheet via PWA Share Target).
2. Server validates it: `%PDF` magic bytes, ≤ 10 MB, ≤ 30 pages, not encrypted. It computes SHA-256 to detect duplicates, stores the file in a **private** bucket at `{org_id}/{profile_id}/{report_id}.pdf`, and creates a `reports` row with `status = 'uploaded'`.
3. Server extracts the text. If almost no text is found, it marks the report "looks scanned — not supported yet" and stops kindly.
4. Server applies **best-effort redaction** of direct identifiers (patient name, phone, address, patient/lab IDs) before any text is sent to the AI. Keep a local, non-AI parse of patient name/age/sex only to warn if the report seems to belong to a different profile.
5. `aiService.extractReport` returns structured JSON. Then run the deterministic post-processing:
   - Map names with the dictionary first; use AI only for unknown names.
   - Parse values and reference ranges.
   - Normalise units with the curated table.
   - Run the **source-grounding check**: every extracted value string must appear in the raw PDF text. If it does not, flag it red.
6. Results are saved as **draft**, and the user lands on the **Confirm screen**.
7. Only after confirmation do the results become `confirmed`. Trends and summaries use **confirmed values only**.

Design for serverless time limits (verify current Vercel Hobby limits). If extraction may run long, process it asynchronously with a status the UI polls, rather than holding one request open.

---

## 5. Medical-safety guardrails (non-negotiable; copy into CLAUDE.md)

1. No diagnosis, no condition names inferred from values, no risk scores, no medication, dose, diet, or lifestyle advice, no "you should".
2. Language is neutral and descriptive: "Vitamin D rose from 18 to 26 ng/mL. It is still below the range printed on your report (30–100)." Never "deficient", "dangerous", "normal for you", or "improving" as a value judgement. "Higher / lower / within / above / below the report's range" is fine.
3. **Reference ranges come from the report itself.** Ranges differ by lab, age, and sex, so never substitute a "standard" range. If a report has no range, show none.
4. **Summaries are built from deterministic facts.** Code computes the comparisons (previous vs current, delta, position relative to the report's range). The AI only turns those facts into readable sentences. A post-check rejects the summary and falls back to a plain template if any of these is true:
   - it contains a number not present in the facts
   - it uses a phrase from a banned list (`diagnos`, `disease`, `you should`, `recommend`, `treat`, `cure`, `risk of`, `dangerous`, `deficien`, `take`, `stop`, `increase your`, `decrease your`, …)
   - it is longer than the limit
5. A persistent, visible disclaimer appears in the footer and on every summary and doctor sheet: *"This app organises your lab reports. It is not medical advice. Always discuss your results with a qualified doctor."*
6. The doctor-visit questions come from a **fixed, reviewed list** in code (e.g. "Which of these results would you like me to keep tracking?" or "When should I repeat these tests?"). They are selected by simple rules. They are never AI-generated.
7. No chatbots or free-form "ask about my results" features.
8. Unconfirmed values never appear in charts, summaries, exports labelled as confirmed, or the doctor sheet.

---

## 6. Security, privacy and DPDP Act (non-negotiable)

Treat all report content as **sensitive personal data** under India's Digital Personal Data Protection Act, 2023. Check the current DPDP Rules and their commencement timelines and record what applies in `docs/PRIVACY.md`. Mark anything that needs a lawyer's review as **NEEDS LEGAL REVIEW**. Do not present legal conclusions as settled.

**Auth**
- Supabase Auth with email magic link / OTP. Google OAuth is optional. Phone SMS OTP costs money, so skip it for now and leave a seam for it.
- Secure, httpOnly cookies via `@supabase/ssr`. Session refresh in middleware. Protect every app route.

**Authorisation: Row Level Security on every table, with no exceptions**
- Access flows through organisation membership: `auth.uid()` → `organization_members` → `organizations` → `profiles` → data.
- Write RLS policies per operation (select / insert / update / delete) and keep them minimal.
- Write **automated RLS tests** proving that user A cannot read, update, or delete user B's organisations, profiles, reports, results, events, files, or summaries. CI must fail if any test fails.
- The `service_role` key is used only in server code that truly needs it, never in the browser, and never as a shortcut around RLS for user-initiated reads.

**Storage**
- Private bucket only. Storage policies mirror table RLS using the path prefix. Short-lived signed URLs (≤ 5 minutes) for viewing.

**Data handling**
- Encryption in transit (HTTPS everywhere, HSTS) and at rest (Supabase default). Record both in `docs/SECURITY.md`.
- **No health data in logs, errors, analytics, or AI telemetry.** Write a log-redaction helper and use it everywhere.
- Security headers: strict CSP, `X-Frame-Options: DENY`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy`.
- Rate limiting on upload and every AI-calling endpoint, per user and per IP. Use something free, such as a Postgres-backed counter.
- Validate input with zod at every boundary. Never use `dangerouslySetInnerHTML` with user or AI content.
- Write an `audit_log` row for sensitive actions: upload, confirm, edit value, export, delete profile, delete account, consent change. It stores who, what, and when, never values.

**Consent and user rights**
- A clear consent screen before first upload, in plain English, covering:
  - what is stored and why
  - that report text is processed by a third-party AI provider
  - that, on the current free tier, the provider may use submitted data to improve its models
  - how to withdraw consent
- Consent is versioned and stored. Withdrawing consent stops processing and offers deletion.
- **Export:** a ZIP containing JSON + CSV of all profiles, reports, results, and events, plus the original PDFs.
- **Delete:**
  - permanently delete a single report, a profile, or the whole account
  - cascade to storage objects
  - confirm with a typed confirmation
  - document any backup-retention caveat
- **Children:** profiles for people under 18 may fall under DPDP's verifiable parental/guardian consent requirements. For v1, require a guardian attestation checkbox when a profile's date of birth is under 18, and flag it **NEEDS LEGAL REVIEW**.

**Hard gate in code and docs:** while `AI_PROVIDER_DATA_TRAINING=possible` (true for the free tier), a server-side config flag `ALLOW_NON_FAMILY_SIGNUPS` must stay `false`. Sign-up is invite/allow-list only. Production requires a provider plan whose terms exclude training on our data (Section 13).

Real reports go only in `fixtures/private/` (gitignored) or the running app. Never paste real report contents into commits, issues, docs, test snapshots, or logs.

---

## 7. Data model (Postgres; write as migrations, with RLS on all tables)

Use UUID primary keys, `created_at`/`updated_at` timestamps, and soft-delete only where noted. Otherwise use hard delete with cascades so "delete my data" is real.

- **organizations** — `id, type ('personal'|'lab'), name, plan ('free'), created_by`. Every user gets a personal organisation at sign-up. Labs come later.
- **organization_members** — `org_id, user_id, role ('owner'|'caregiver'|'viewer')`. Unique `(org_id, user_id)`.
- **profiles** — `id, org_id, display_name, date_of_birth (nullable), sex (nullable), relation_to_owner, guardian_attested_at (nullable)`. These are the people whose reports are tracked.
- **consents** — `user_id, consent_version, accepted_at, withdrawn_at`.
- **reports** — `id, org_id, profile_id, lab_name, report_date, collected_at (nullable), file_path, file_sha256, page_count, status ('uploaded'|'extracting'|'needs_review'|'confirmed'|'failed'|'unsupported'), source ('upload'|'share_target'), confirmed_at, confirmed_by`. Unique `(profile_id, file_sha256)`.
- **report_texts** — `report_id, raw_text, extractor_version`. Kept separately so extraction can be re-run with better models. Covered by the same RLS.
- **extraction_runs** — `id, report_id, provider, model, prompt_version, status, latency_ms, input_tokens, output_tokens, error_code, raw_output (jsonb)`.
- **test_definitions** (master dictionary) — `id, canonical_name, short_name, category (e.g. 'Thyroid','Lipids','CBC','Vitamins','Kidney','Liver','Diabetes'), canonical_unit, value_type ('numeric'|'qualitative'), plain_description (≤ 25 words, neutral, reviewed), loinc_code (nullable)`.
- **test_aliases** — `alias_normalized (unique), test_id, source ('seed'|'ai'|'user'), confidence, verified (bool), created_at`. Normalise aliases by lower-casing, trimming, collapsing whitespace, and stripping punctuation.
- **unit_conversions** — `test_id, from_unit, to_unit, factor, offset, source_citation`. These are test-specific; glucose is not creatinine.
- **test_results** — `id, report_id, profile_id, test_id (nullable until mapped), original_name, value_raw, value_numeric (nullable), comparator ('<','>','<=','>=',null), value_text (for qualitative), unit_raw, value_canonical, unit_canonical, ref_low, ref_high, ref_text, lab_flag ('H'|'L'|null), page_number, grounding_ok (bool), status ('draft'|'confirmed'), edited_by_user (bool), original_ai_value (for audit)`.
- **treatment_events** — `id, profile_id, event_date, type ('medication_started'|'dose_changed'|'medication_stopped'|'supplement_started'|'supplement_stopped'|'other'), label, notes`.
- **report_summaries** — `report_id, text, facts (jsonb), generator ('ai'|'template'), model, prompt_version`.
- **audit_log** — `id, org_id, actor_user_id, action, entity_type, entity_id, created_at`. Never store values.
- **entitlements / plans** — a minimal table plus `lib/entitlements.ts` (`canUpload(org)`, `maxProfiles(org)`), all unlimited/free for now. This is the seam for freemium and lab plans later.

Indexes: `test_results(profile_id, test_id, report_id)`, `reports(profile_id, report_date)`, `test_aliases(alias_normalized)`.

Generate TypeScript types from the schema (`supabase gen types`) and use them everywhere.

---

## 8. Feature specifications and acceptance criteria

### 8.1 Upload (in-app and via share sheet)
- A large "Add report" button on the profile home opens the file picker (PDF only).
- **PWA Share Target:** in the web app manifest, declare `share_target` (POST, `multipart/form-data`, accepting `application/pdf`) so that on Android, after the app is installed to the home screen, "Share → Report Tracker" from WhatsApp sends the PDF straight in. Handle it at a route that asks "Which person is this report for?" if there is more than one profile.
- iOS Safari does not support Web Share Target. Show iOS users a short "Save to Files, then tap Add report" tip. Detect the platform; do not nag.
- Duplicate PDF (same hash for the same profile): say "You've already added this report" and link to it.
- **Acceptance:**
  - Uploading a synthetic PDF on a 360 px-wide viewport reaches the Confirm screen.
  - Share-target flow works on an installed PWA in Android Chrome. Document the manual test steps.
  - Oversized, non-PDF, encrypted, and scanned files show friendly errors.

### 8.2 Extraction
- Extract: lab name, report date (prefer sample collection date, else report date; store both if present), and for each test: name, value, unit, reference range text, and lab flag.
- Handle common Indian report patterns:
  - multi-page reports with repeated headers and footers
  - "Method" columns
  - `H`/`L`/`*` flags
  - ranges like `13.0 - 17.0`, `< 200`, `> 40`
  - multi-tier ranges like "Desirable < 200 / Borderline 200–239 / High ≥ 240" (keep these in `ref_text`; set low/high only when unambiguous)
  - qualitative results ("Negative", "Reactive", "Trace")
  - values with comparators (`<0.5`)
  - section headings (Haemogram, Lipid Profile, Thyroid Profile)
- Prompt files are versioned, include 2–3 short synthetic examples, and instruct the model to return `null` rather than guess. The model must **not** convert units or invent ranges.
- **Grounding check** (Section 4.3). Values that fail it are highlighted for the user and can never be auto-confirmed.
- If extraction fails entirely, offer manual entry on the same Confirm screen.
- **Acceptance:** the eval script (Section 11) reports field-level accuracy on synthetic fixtures. Target ≥ 95% exact-match on value, unit, and test mapping before the Confirm step. Report the actual number honestly.

### 8.3 Confirm screen (accuracy-critical)
- A simple vertical list grouped by section. Each row shows: test name (canonical, with original name in small text), value + unit (large), and the report's range.
- Edit any field inline, add a missing test, or delete a wrong row.
- Rows needing attention (grounding failed, unmapped name, unit not recognised, low confidence) are pinned at the top with a plain reason, e.g. "We couldn't find this number in the PDF. Please check it."
- A "View original PDF" button opens the PDF (signed URL), ideally at the right page.
- Report date and lab name are editable at the top.
- One clear primary action: **"These values are correct — Save"**. Saving with unresolved red rows requires each to be fixed or explicitly deleted.
- Record edits (`edited_by_user`, `original_ai_value`) so extraction quality can be measured later.
- **Acceptance:** no path exists by which a draft value reaches charts, summaries, exports-as-confirmed, or the doctor sheet. Cover this with tests.

### 8.4 Test-name dictionary and unit normalisation
- Seed roughly 80 common Indian panel tests with canonical names, units, categories, short neutral descriptions, and **aliases**. Panels: CBC, lipid profile, HbA1c, fasting/PP glucose, thyroid (TSH, T3, T4, FT3, FT4), Vitamin D (25-OH), B12, iron studies/ferritin, kidney (creatinine, urea, BUN, uric acid, eGFR), liver (SGOT/AST, SGPT/ALT, ALP, bilirubin, albumin), electrolytes, calcium. Alias examples: "Hb", "Hgb", "HAEMOGLOBIN", "Hemoglobin (Hb)"; "SGPT", "ALT (SGPT)"; "25 OH Vitamin D", "Vit D Total".
- Lookup order:
  1. normalised exact alias
  2. deterministic fuzzy match (with a strict threshold, and only to suggest)
  3. `aiService.mapTestName`, constrained to choose from the existing `test_definitions` IDs or return `unknown`
- Save AI mappings with `source='ai', verified=false`. The user confirming the result marks the alias verified. The AI is never called twice for the same alias.
- **Unit conversion is deterministic only**, from `unit_conversions`, with a `source_citation` for each factor. Examples to verify and cite: Vitamin D ng/mL↔nmol/L, glucose mg/dL↔mmol/L, creatinine mg/dL↔µmol/L, haemoglobin g/dL↔g/L, cholesterol mg/dL↔mmol/L. Every factor has a unit test. Unknown unit → keep the raw value, do not plot it on a mixed-unit chart, and flag it.
- Display values in the unit the user's labs most often use. Always keep the raw value.

### 8.5 Trend charts
- Per profile: a list of tracked tests, grouped by category, with the latest value, date, and an arrow (↑ / ↓ / →) versus the previous confirmed result, plus "within / above / below report range".
- Per test: a line chart over time with:
  - the **report's reference range shaded** (if ranges differ between reports, shade per point or use the latest and say so)
  - large point markers
  - date axis in `MMM YYYY`
  - **treatment event markers** as vertical lines with labels
  - a tap target on each point showing value, date, and lab
- Charts should look modern and clean, not like default library output: a refined palette from `docs/DESIGN.md`, a soft reference band, minimal gridlines and direct labels instead of legends where possible.
- Underneath: a simple table of all values, which also serves as the accessible alternative to the chart.
- Do not use colour alone to convey meaning (add icons and words). Meet WCAG AA contrast at minimum.
- A single result shows a value card, not a one-point chart.

### 8.6 Plain-language summary
- After a report is confirmed, compute facts:
  - for each test also in the previous report: previous value and date, current value and date, direction, and position relative to the current report's range
  - which tests are new
  - which tests are missing compared with last time
- Summary: 3–6 short sentences, neutral, factual, and following Section 5. AI phrasing comes from the facts with a post-check; otherwise use the template fallback. Show "Generated from your confirmed values" and the disclaimer.
- **Acceptance:** unit tests cover the post-check (number injection, banned phrases, length) and template output.

### 8.7 Family profiles and caregiver mode
- One account manages several profiles (Self, Mother, Father, …), with a big, obvious profile switcher at the top.
- Roles in the data model: `owner`, `caregiver`, `viewer`. In v1 UI, implement owner + invite caregiver by email (invite token, expiry, revocable). Document `viewer` as built in the data model but not yet exposed in the UI, if time is short.
- Each profile has its own reports, trends, events, summaries, and doctor sheet.

### 8.8 Treatment timeline
- Add, edit, or delete events: date, type (fixed list), short label (e.g. "Started thyroid tablet"), optional notes.
- Events show on all charts for that profile, plus a chronological timeline view that mixes reports and events.
- The app never suggests events, doses, or medications. It only records what the user enters.

### 8.9 Doctor visit sheet
- For a profile, the user selects the tests (default: those with ≥ 2 results or outside the report range) and the date range. The app generates a **one-page A4 printable view**:
  - name, age, date generated
  - a small table for each test: latest 3–5 values with dates
  - small sparkline charts
  - treatment events in the period
  - 3–5 questions from the fixed list (Section 5.6)
  - the disclaimer
- Print uses CSS `@media print`; "Save as PDF" goes through the browser print dialog. Share uses the Web Share API where supported. No interpretation or recommendations.
- **Acceptance:** a Playwright screenshot of the print view fits on one A4 page for 6 tests.

### 8.10 Account and data controls
- Settings: profiles, caregivers, consent status, **Export my data**, **Delete a profile**, **Delete my account**, disclaimer, privacy notice, and a contact/grievance placeholder (NEEDS LEGAL REVIEW).

---

## 9. UX and visual design: modern, crafted, accessible, no "AI slop"

**Direction.** The app should feel like a well-funded, modern consumer health product that a real design team shipped. It should be confident, calm, precise and warm. It must not look like a hospital portal, a template dashboard, or an "app for seniors".

**Process (mandatory):**
1. Before writing any UI code, read **taste-design**, **frontend-design** and **impeccable-design** (Section 10).
2. **Create 2–3 genuinely different design directions** (not colour swaps of one layout). Each needs:
   - a name and a one-paragraph rationale, with 2–3 reference qualities (e.g. "editorial typography, generous whitespace, data shown like a premium fitness/finance app")
   - its type pairing, colour system (neutral base, one confident accent, non-alarmist semantic colours for above/below/within range), and radius/elevation/motion character
   - the **same three representative screens**, built as real pages under `/dev/directions/<name>` using synthetic data:
     - the profile home with the test list
     - a single-test trend chart with the range band and an event marker
     - the Confirm screen
   - an impeccable-design self-critique, and a check that it meets the accessibility baselines below

   Take screenshots at 360 px and 1280 px into `docs/screenshots/directions/`. Write `docs/DESIGN_OPTIONS.md` with the screenshots, a short comparison, and **your recommendation and why**.
3. **Design Approval Gate (the only stop).**
   - Set `PROGRESS.md` → *Current milestone* to `WAITING: design approval` and commit.
   - Ask me to choose, using the AskUserQuestion tool if available, otherwise a plain question. Label your recommended direction "(Recommended)". Include the screenshot paths and the command to view the pages locally.
   - Accept "A", "B", "C", "mix: A's type with B's colours", "you pick" (use your recommendation), or specific change requests (apply them, then ask once more).
   - Record the final choice in `docs/DECISIONS.md`.
   - Then:
     - write the final `docs/DESIGN.md` (direction, type scale, colours, spacing, radius, elevation, motion, component inventory, and the do / don't list below)
     - build the design system (tokens + core components) and `/dev/styleguide`
     - delete the unused direction pages
     - continue autonomously; no further design approvals are needed
4. At the end of every UI milestone, run an **impeccable-design critique/audit** on real screenshots (taken with playwright-cli at 360 px and 1280 px). List what reads as generic or AI-made, fix it, and keep before/after screenshots in `docs/screenshots/`.

**Avoid ("AI slop" tells):**
- default purple/indigo-to-blue gradients
- glassmorphism for its own sake
- emoji as icons
- generic stock-style hero illustrations
- everything in identical rounded cards with drop shadows
- centred-everything layouts
- "Welcome back! 👋" filler copy
- meaningless badges or sparkles
- inconsistent icon sets
- default shadcn look shipped unchanged
- lorem-ipsum-like marketing text
- dashboards stuffed with stat tiles that say nothing

**Do:**
- Use a distinctive but highly legible typeface pairing (verify licences; prefer free, well-hinted fonts that render clearly at small and large sizes).
- Use real typographic hierarchy, so a value like **26 ng/mL** is the hero of its card.
- Use purposeful whitespace, one consistent icon set, and subtle, quick motion that respects `prefers-reduced-motion`.
- Make charts that look as considered as the rest of the UI.
- Write microcopy in a human, plain, reassuring voice.

**Accessibility and inclusive defaults** (these are quality baselines, not an "elderly mode"):
- Body text ≥ 16 px (17–18 px preferred on mobile). Key values large and bold. Line-height ≥ 1.5.
- Tap targets ≥ 44–48 px. WCAG AA contrast at minimum.
- Layouts must hold up at 200% browser zoom and with large system font settings. Provide a simple **text-size setting** (Default / Large) in Settings for users who want it.
- One clear primary action per screen. Plain words: "Add report", not "Ingest". No jargon in UI chrome. Expand medical abbreviations next to the original (e.g. "TSH (Thyroid Stimulating Hormone)").
- Clear empty states, loading states with real progress ("Reading your report… usually 10–20 seconds"), and errors that say what happened and what to do next.
- Works fully at 360 px wide, then scales up to tablet and desktop. Respect system font scaling (test at 200% zoom). Respect `prefers-reduced-motion`.
- Installable PWA: manifest, icons, theme colour, offline shell (cache app shell only, **never cache health data** in the service worker).
- Accessibility:
  - semantic HTML, labels on every input, visible focus states, keyboard navigable
  - charts have table alternatives
  - automated axe checks in Playwright

---

## 10. Skills, tools and agents: use them deliberately

**First action of the session:** list the skills, plugins, slash commands and MCP servers available to you in this environment (it may be the VS Code extension, which exposes a subset of the CLI's commands), and tell me which of the following you found. If one is missing, proceed without it and say so. Do not fake its output.

| When | Use | How |
|---|---|---|
| Planning (start of M1) | The **Plan** subagent | Architecture, data model, and milestone task breakdown into `docs/PLAN.md`, then build straight away |
| Verifying external facts (DPDP Rules status, Gemini model IDs and free-tier data terms, Vercel/Supabase limits) | Web search; the **deep-research** skill for the DPDP/privacy review | Cite sources in `docs/PRIVACY.md` / `docs/DECISIONS.md` |
| Before any UI work, and at the end of every UI milestone | **taste-design**, **frontend-design**, **impeccable-design** skills (mandatory) | Use taste-design + frontend-design to create the 2–3 design directions for the Design Approval Gate, then `docs/DESIGN.md` and the design system **before** feature screens. Use impeccable-design to critique/audit real screenshots at the end of each UI milestone and fix anything that reads as generic or AI-made (Section 9). Aim for modern and distinctive **and** accessible; never trade legibility for novelty |
| Before any chart code | **dataviz** skill | Palette, reference-band styling, marker and label rules, accessible colour |
| Synthetic test reports and PDF handling | **pdf** and **pdf-reading** skills | Generate realistic but clearly fake lab PDFs (Section 11). Inspect real PDFs locally to design the extractor |
| Testing in a real browser | **playwright-cli** skill (and Playwright test runner) | E2E flows; screenshots at 360, 768, 1280 px; print view; axe accessibility checks; console/network error checks |
| Independent review | A **separate general-purpose subagent** that did not write the code, plus the built-in `/security-review` and `/review` commands **if available in this environment** (the VS Code extension supports only a subset of commands; if they're missing, the subagent review alone is enough) | At the end of M2 and M4: security review (RLS, storage, secrets, logging, injection) and medical-safety review (Section 5 compliance). Fix findings, then re-review |
| Parallel exploration | **Explore** subagent | Only for broad codebase/library searches. Do not spawn agents for small tasks |
| Database work | Supabase CLI (migrations in repo). Optionally a Supabase MCP server if connected, **read-only / dev project only** | Every schema change is a migration file. Never hand-edit production |
| Repeatable workflows (M4) | **skill-creator** skill | Create project skills: `add-lab-test` (add canonical test + aliases + cited unit conversions + tests), `run-extraction-eval`, `release-checklist` |
| App icon / simple brand assets (optional) | Canva connector if available; otherwise a simple SVG | Keep it simple and original |

Use a tool only where it adds value. Do not invoke skills just to tick a box.

---

## 11. Testing and quality

- **Synthetic fixtures** (`fixtures/synthetic/`): generate 12–15 PDFs that mimic varied Indian lab layouts:
  - single- and multi-page
  - different column orders
  - flags, multi-tier ranges, qualitative values, comparator values
  - alternate test names and different units for the same test
  - the same "patient" over 4–6 dates with realistic changes, so trends are meaningful
  - **one PDF that is image-only**, to test the "scanned" path

  Use **fictional lab names**, a fictional patient, and a "SAMPLE — NOT A REAL REPORT" watermark on every page. Each PDF has a hand-checked `*.truth.json`.
- **Eval runner** (`npm run eval`): runs extraction on all fixtures through the real provider (or mock with `--mock`). It reports per-field accuracy, grounding failures, unmapped names, and AI calls made versus dictionary hits, and writes `eval/report.md`. Run it at the end of M2 and M4 and record the numbers in `PROGRESS.md`. Real-provider runs count against the free-tier limits, so batch them and don't repeat a run on unchanged code.
- **Unit tests:** value/range parsing, alias normalisation, unit conversions (every factor), trend direction, summary fact computation, summary post-check, entitlements, redaction.
- **RLS tests:** cross-tenant isolation for every table and the storage bucket (Section 6).
- **E2E (Playwright):** sign-up/consent → create profile → upload → confirm with an edit → see trend → add event → see marker → generate doctor sheet → export → delete profile. Run at mobile viewport.
- **CI** must pass on every PR before merge.
- **Private evaluation:** provide a script that runs the eval against `fixtures/private/` locally, writing results only to a gitignored folder, so the owner can measure accuracy on the mother's real reports without them ever leaving the machine except to the AI provider.

---

## 12. Build order (four milestones; the only stop is the Design Approval Gate in M1)

Work through these in order without pausing. Track every task in `PROGRESS.md`. A milestone is done when its checks pass and it is merged to `main`.

**M1 — Foundation and design system**
- Inventory your skills and tools (Section 10). Verify current external facts. Write `CLAUDE.md`, `PROGRESS.md`, `docs/PLAN.md`, `.env.example` and `NEEDS_FROM_OWNER.md` (keys and accounts, with non-expert steps).
- Scaffold Next.js + TS strict + Tailwind + lint/format. Set up Supabase local dev, all migrations, RLS + RLS tests, generated types, and seed data (dictionary/aliases/conversions, with citations).
- Build the non-visual groundwork first, so the most work is done before the gate: auth logic, server actions, the domain libraries (`lib/normalize`, `lib/domain`), security headers, and CI.
- Build the design directions and pass the **Design Approval Gate** (Section 9). Then build the chosen design system and `/dev/styleguide`.
- Build the screens for auth (magic link), consent, personal organisation creation, profiles with switcher, the disclaimer, and the PWA shell.
- **Done when:** CI green, RLS tests pass, and the sign-up → consent → profiles flow works at 360 px and 1280 px.

**M2 — Upload, extraction, confirm**
- Build file validation and storage, PDF text extraction, redaction, `aiService` (Gemini + mock), versioned prompts, dictionary lookup + AI mapping cache, unit normalisation, grounding check, and the Confirm screen.
- Add the share target, synthetic fixtures + eval runner, and rate limiting.
- Run the independent security + medical-safety review (Section 10) and fix its findings.
- **Done when:** the upload → confirm flow passes e2e with the mock provider, the eval has been run (on Gemini if a key exists, otherwise on mock, with the reason noted), and review findings are fixed or logged.

**M3 — Insights, family and data rights**
- Build trends (list, charts with range shading and event markers, tables), the treatment timeline, summaries (facts + AI phrasing + post-check + template fallback), caregiver invites, the doctor visit sheet, export ZIP, deletes cascading to storage, and the audit log.
- **Done when:** the full e2e journey in Section 11 passes and the impeccable-design audit fixes are applied.

**M4 — Hardening and handover**
- Run the axe accessibility pass, a performance pass (Lighthouse mobile: aim ≥ 90), the final independent security review + `/security-review`, and a dependency audit.
- Deploy to Vercel only if allowed by Section 1A.
- Write the docs (Section 14), create project skills with skill-creator, and re-run the eval.
- **Done when:** everything in Section 14 exists. `PROGRESS.md` then holds the final report and a production go/no-go list.

---

## 13. Built so production is a short step (prepare now, do not purchase)

Write `docs/PRODUCTION.md` as an ordered checklist. Each item gets an owner, an estimated effort, and "config change" vs "code change". The aim is for nearly everything to be config. It must include:

1. **AI provider with no-training terms** (paid Gemini API tier / Vertex AI, or another provider). Requires only env changes plus an adapter if the provider differs. Then set `ALLOW_NON_FAMILY_SIGNUPS=true` only after this is done.
2. **Separate Supabase production project** (Mumbai), paid plan for no auto-pause, backups / PITR, and migrations applied via CI.
3. **Vercel Pro** (Hobby is non-commercial), custom domain, production env vars, and preview vs production environments.
4. **Legal:**
   - privacy notice and terms reviewed by an Indian lawyer
   - DPDP obligations (consent manager considerations, grievance officer, breach notification process, children's data, retention policy)
   - all items marked NEEDS LEGAL REVIEW
5. **Transactional email** provider for auth emails (the Supabase default sender is rate-limited), with SPF/DKIM.
6. **Monitoring:** error tracking with PHI scrubbing, uptime check, and alerting on extraction failure rate.
7. **Rate limits and abuse protection** tuned for real traffic, plus CAPTCHA on sign-up if needed.
8. **Incident response and breach runbook** (`docs/RUNBOOK.md`).
9. **Later roadmap seams** already in place: `organizations.type='lab'`, roles, entitlements/plans table, `extraction_runs` for re-processing with better models, i18n-ready strings, and a native-app path (the PWA, or Capacitor wrapping the same codebase).

---

## 14. Final deliverables

- Working app: runs locally with `npm run dev` + `supabase start` (mock AI if no key). Deployed to a free Vercel preview only if Section 1A allows; otherwise deploy-ready with steps in `NEEDS_FROM_OWNER.md`.
- `PROGRESS.md` (final state + go/no-go list) and `NEEDS_FROM_OWNER.md` (everything only the owner can do, in plain steps).
- `README.md`: a plain-English setup guide for a non-expert (install, keys, run, test, deploy), plus troubleshooting.
- `CLAUDE.md`, `.env.example` (every variable documented, no real values).
- `docs/`: PLAN, DECISIONS, OPEN_QUESTIONS, DESIGN, SECURITY, PRIVACY, PRODUCTION, RUNBOOK.
- `eval/report.md` with the latest numbers.
- Green CI, with test commands documented.
- A final summary listing:
  - what works
  - what was tested and how
  - known limitations (scanned PDFs, iOS share sheet, redaction is best-effort, free-tier AI data terms)
  - the top 5 next steps

---

## 15. Out of scope for v1 (do not build)

Scanned/image OCR, diet or nutrition advice, any diagnosis or risk scoring, chatbots, lab integrations/APIs, payments, app-store publishing, custom domain, multiple languages, push notifications.

---

**Begin now.**
- If `PROGRESS.md` already exists, follow the resume protocol (Section 1B) and continue from *Next action*.
- Otherwise start M1: briefly report the skills/tools you found, then create `CLAUDE.md` and `PROGRESS.md` and build. Don't wait for replies, except at the Design Approval Gate.
