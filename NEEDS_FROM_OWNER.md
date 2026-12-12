# Needs from the owner

Things only you can do. Nothing here blocks local development: the app runs on your computer with a local database and a stand-in ("mock") AI.

## Read this first: real reports and the free Gemini tier

Google's terms for the **free** Gemini API (effective 23 Mar 2026) say that submitted content is used to improve Google's products, that human reviewers may read it, and that you should **not submit sensitive or personal information** to the free tier.

The app removes names, phone numbers, addresses and IDs before sending report text to the AI, but this is best-effort, and the test values themselves are still sent. Before uploading your mother's real reports with a free Gemini key, decide whether you and she are comfortable with that. The alternatives are:

- keep using the mock AI and type values in by hand on the Confirm screen (nothing leaves your computer), or
- move to a paid Gemini tier, whose terms exclude training (this costs money, so it is a production step; see `docs/PRODUCTION.md`).

## 1. Optional: a free Gemini API key (enables real extraction)

1. Go to https://aistudio.google.com/ and sign in with a Google account.
2. Choose **Get API key** → **Create API key**. Do **not** enable billing.
3. Open the file `.env.local` in this folder and paste the key after `AI_API_KEY=`.
4. Restart the app (`npm run dev`).

Without a key the app uses the mock AI: synthetic sample reports extract correctly, any other PDF opens the Confirm screen empty for manual entry.

## 2. Allow your own email to sign in

Sign-up is invite-only by design. Locally, these addresses already work: `owner@example.test`, `caregiver@example.test`, `other@example.test`. Sign-in codes arrive in the local mail viewer at http://127.0.0.1:54324, not in a real inbox.

To allow a real address on a cloud project, run this in the Supabase SQL editor:

```sql
insert into public.signup_allowlist (email) values ('you@example.com');
```

## 3. Later: cloud accounts for a preview deployment (all free)

Not done for you, because the build must never create accounts or sign in on your behalf.

1. **Supabase**: create a free project at https://supabase.com in region **Mumbai (ap-south-1)**. Copy the project URL, anon key and service-role key into Vercel's environment variables (step 3). Apply the database with `npx supabase link` then `npx supabase db push`.
2. **GitHub**: done. Private repository https://github.com/dvsnehal/Trackify (branches `main` and `build/v1`).
3. **Vercel**: create a free Hobby account at https://vercel.com, import the GitHub repository, and add every variable from `.env.example`. Hobby is for personal, non-commercial use only.

## 4. Settings to copy when you create the cloud Supabase project

In the Supabase dashboard, under Authentication:

- **Confirm email: ON.** This matters for security: with it off, someone could register an invited address before its owner does.
- Email code (OTP) expiry: 600 seconds.
- Email templates "Magic Link" and "Confirm signup": paste the contents of `supabase/templates/code.html` into both.
- Site URL and redirect URL: your real address, ending in `/auth/confirm` for the redirect.

## 5. Decisions that need a lawyer

Everything marked **NEEDS LEGAL REVIEW** in `docs/PRIVACY.md`.

## 6. From the panel review (11 Dec 2026): things only a clinician or you can do

The app is built to wait for these. Nothing below is guessed by the app.

- **Critical-value thresholds (a clinician).** `lib/domain/critical.ts` ships an empty, unreviewed list, so no red card can appear yet. A clinician fills in, per test: the limit, the unit (the dictionary's canonical unit), their name and the review date. Only then does the Confirm screen show the red "Please look at this before saving" card and require "I have seen this".
- **Sentence and question templates (a clinician).** Every summary sentence (`lib/domain/summary.ts`) and every doctor-sheet question (`lib/domain/questions.ts`).
- **Sensitive-test list and consent copy (a clinician).** Patient consent (panel M6) is built. The wording the person sees is a DRAFT in `lib/strings.ts` (`PATIENT_CONSENT_POINTS`). The sensitive list is empty: a reviewed list becomes a migration that sets `test_definitions.sensitive = true` for those slugs, and reports containing them are then hidden from caregivers other than the owner and whoever added the person.
- **Photo intake (you).** Not built: a photo can't have names removed before it reaches Gemini's free tier, where Google may use it. Options: a paid / no-training AI tier, or reading the photo on the device first. Until then, PDFs only (sharing from WhatsApp already works).
- **Name test (you).** Test "LabSaathi" against two care-focused names before any public launch (panel M1). The subtitle "Your family's lab reports, between doctor visits." is already in.
