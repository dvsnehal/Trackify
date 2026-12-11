// All user-facing copy that is reused or safety-relevant lives here, so i18n can be added later
// without touching components (§3). Plain words, no jargon, no judgement (§5).

export const DISCLAIMER =
  "This app organises your lab reports. It is not medical advice. Always discuss your results with a qualified doctor.";

export const APP_NAME = "Report Tracker";
// Panel ruling M1: keep the name for this build; subtitle below. Name test before public launch (NEEDS_FROM_OWNER.md).
export const TAGLINE = "Your family\u2019s lab reports, between doctor visits.";

export const POSITION_WORDS = { within: "Within range", above: "Above range", below: "Below range" } as const;
export const RANGE_CHIP = { within: "Within the report\u2019s range", above: "Above the report\u2019s range", below: "Below the report\u2019s range" } as const;
export const DIRECTION_WORDS = { up: "Up from", down: "Down from", same: "Same as" } as const;

export const RELATIONS = ["Self", "Mother", "Father", "Spouse", "Child", "Grandparent", "Other"] as const;

export const EVENT_TYPES = {
  medication_started: "Started a medicine",
  dose_changed: "Dose changed",
  medication_stopped: "Stopped a medicine",
  supplement_started: "Started a supplement",
  supplement_stopped: "Stopped a supplement",
  other: "Something else",
} as const;

export const ATTENTION_REASONS = {
  ungrounded: "We couldn't find this number in the PDF. Please check it.",
  in_range: "This number is also part of the range printed on the report. Please check it is the result itself.",
  elsewhere: "This number is in the PDF, but not on this test's line. Please check it.",
  unmapped: "We don't recognise this test name yet. It will be saved under the name printed on the report.",
  unit_unknown: "We don't recognise this unit for this test. Please check it. It won't be drawn on the chart until the unit matches.",
  low_confidence: "We're not sure we read this correctly. Please check it.",
} as const;

// Consent (§6). Bump the version whenever the text changes: users are asked again.
export const CONSENT_VERSION = "2026-11-14";
export const CONSENT_POINTS = [
  { title: "What we store", body: "The PDF reports you add, the test results read from them, and the notes you write. We store them so you can see how results change over time." },
  { title: "An outside AI service reads your reports", body: "To read the values, the text of each report is sent to Google's Gemini AI service. Before sending, we try to remove names, phone numbers, addresses and ID numbers, but this is not perfect, and the test names and values are sent." },
  { title: "Google may use that text", body: "This app currently uses Google's free tier. Under its terms, Google may use what is sent to improve its products, and people at Google may read it." },
  { title: "You stay in control", body: "You can download everything, delete a report, a person, or your whole account at any time in Settings. You can withdraw this consent in Settings; we then stop reading new reports and offer to delete your data." },
] as const;

// Panel M6: what the person is asked before other family caregivers see their reports.
// DRAFT wording, waiting for clinician / legal review (NEEDS_FROM_OWNER.md section 6).
export const PATIENT_CONSENT_DAYS = 14;
export const PATIENT_CONSENT_POINTS = [
  "Your lab reports are kept in this app by the family member who added you, so they can see how results change over time.",
  "If you allow it, other family members they invited as caregivers can also see your reports and results.",
  "Some tests may be kept from caregivers even if you allow it.",
  "You can change your mind at any time: ask the family member who added you, and caregivers stop seeing your reports at once.",
] as const;

export const ERRORS = {
  generic: "Something went wrong on our side. Please try again in a minute.",
  rate_limited: "That's a lot of tries in a short time. Please wait a few minutes and try again.",
  not_pdf: "That file isn't a PDF. Please choose the PDF your lab sent you.",
  too_large: "That file is larger than 10 MB. Please ask your lab for a smaller PDF.",
  too_many_pages: "That PDF has more than 30 pages, which is more than we can read.",
  encrypted: "That PDF is password-protected. Open it with its password, save a copy without one, and add that copy.",
  scanned: "This PDF looks like a photo or scan, and we can't read those yet. You can still keep it here and type the values in yourself.",
  unreadable: "We couldn't open that PDF. It may be damaged. Please try downloading it from your lab again.",
  duplicate: "You've already added this report.",
  consent_needed: "Please review and accept how your data is used before adding a report.",
} as const;
