# Privacy and the DPDP Act

Working notes for the owner and a future lawyer. **Nothing here is legal advice.** Items marked **NEEDS LEGAL REVIEW** are open questions, not conclusions.

How this was checked: web searches and law-firm summaries on 14 Nov 2026. The official Gazette text of the Act and Rules was not read directly, and the deeper multi-source research pass the build plan called for was not run. Treat dates and scope below as "reported", and confirm them.

## What applies and when (as reported)

India's Digital Personal Data Protection Act, 2023 is being brought into force in stages under the DPDP Rules, 2025 (notified 13–14 Nov 2025):

| Stage | Date | What |
|---|---|---|
| 1 | 14 Nov 2025 | Definitions, the Data Protection Board, rule-making |
| 2 | 14 Nov 2026 | Registration and obligations of consent managers |
| 3 | 14 May 2027 | The main obligations: notice and consent, security safeguards, breach notification, children's data, rights of individuals, grievance redressal |

Sources: [AZB & Partners](https://www.azbpartners.com/bank/update-indias-digital-personal-data-protection-framework-comes-into-effect/), [SCC Online](https://www.scconline.com/blog/post/2025/12/26/digital-personal-data-protection-rules-2025-key-highlights/), [Mondaq](https://www.mondaq.com/india/privacy-protection/1708314/update-indias-digital-personal-data-protection-framework-comes-into-effect), [S.S. Rana](https://ssrana.in/articles/meity-notifies-final-digital-personal-data-protection-rules-2025/).

**NEEDS LEGAL REVIEW:** whether a family-only prototype falls under the Act's exemption for personal or domestic purposes; it clearly stops applying once the app is offered to others.

## What the app does today

| Topic | What is built | Open question |
|---|---|---|
| Notice and consent | A plain-English consent screen before any upload, covering what is stored, the outside AI provider, that the free tier may train on the data, and how to withdraw. Consent is versioned and stored with a timestamp. Server actions refuse uploads without it. | **NEEDS LEGAL REVIEW:** whether the wording meets the Act's notice requirements (itemised data, purposes, how to complain to the Board), and whether notice must be offered in other Indian languages. |
| Withdrawal | Settings → Withdraw my consent. Processing stops immediately; the user is offered export and deletion. | **NEEDS LEGAL REVIEW:** whether existing data must be erased on withdrawal without a further request. |
| Access and portability | Settings → Export my data: ZIP of CSV + JSON + original PDFs. | |
| Erasure | Delete a report, a person, or the whole account. Hard deletes with cascades; files removed first. | Backup retention on a paid plan must be documented to users. **NEEDS LEGAL REVIEW:** a retention policy for inactive accounts. |
| Children | A profile with a date of birth under 18 needs a guardian attestation checkbox, stored with a timestamp. | **NEEDS LEGAL REVIEW:** the Act requires *verifiable* parental consent; a checkbox is probably not enough. Tracking or behavioural monitoring of children is restricted. |
| Security safeguards | See `docs/SECURITY.md`. | **NEEDS LEGAL REVIEW:** whether the Rules' specific safeguards (logging, access control, one-year log retention) are met. |
| Breach notification | A runbook exists (`docs/RUNBOOK.md`). No process has been exercised. | **NEEDS LEGAL REVIEW:** timelines and content for notifying the Board and affected people. |
| Grievance redressal | A placeholder in Settings and the privacy notice. | **NEEDS LEGAL REVIEW:** a named contact and response time are required before public launch. |
| Third-party processing | Report text (after best-effort redaction) goes to Google Gemini. | See the next section. |
| Data location | Local machine today. Planned: Supabase Mumbai (ap-south-1). The AI provider processes data outside India. | **NEEDS LEGAL REVIEW:** cross-border transfer rules and any restricted-country notification. |
| Consent managers | Not used. | **NEEDS LEGAL REVIEW:** whether a registered consent manager is relevant. |
| Significant Data Fiduciary | Not applicable at this scale. | Revisit if offered to labs. |

## The AI provider's terms (Gemini API, terms effective 23 Mar 2026)

Source: https://aistudio.google.com/docs/terms

- **Free ("unpaid") tier:** Google uses submitted content and responses to provide, improve and develop its products, and human reviewers may read it. The terms say not to submit sensitive, confidential or personal information.
- **Paid tier:** prompts and responses are not used to improve products; they are logged for a limited time for abuse detection.
- The terms prohibit use "in clinical practice" or "to provide medical advice", and API clients directed at people under 18.

What this means here:

1. Using the free tier with real reports sends health data, minus identifiers the redaction catches, to a service whose own terms say not to. The consent screen says this plainly. The safest path for real reports is the built-in reader (nothing leaves the machine) or a paid tier.
2. The hard gate in code keeps sign-up closed to invited people while `AI_PROVIDER_DATA_TRAINING=possible`.
3. **NEEDS LEGAL REVIEW:** whether an app that only organises and displays results counts as being used "in clinical practice" or "to provide medical advice" under Google's terms; and whether child profiles make the app one "likely accessed by" under-18s.

## Before any non-family user

Do everything in `docs/PRODUCTION.md` section 4, and have a lawyer who practises Indian data-protection law review this file, the consent text in `lib/strings.ts`, and `app/privacy/page.tsx`.
