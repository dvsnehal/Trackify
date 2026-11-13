// Doctor-visit questions (§5.6): a FIXED, reviewed list. Selected by simple rules. Never AI-generated.
// None of them interprets a value or suggests an action.

export const DOCTOR_QUESTIONS = {
  outside: "Some of these results are outside the range printed on the report. What do they mean for me?",
  changed: "Some of these results have changed since my last test. Is that expected?",
  events: "Could the changes I noted in my treatment timeline be related to these results?",
  repeat: "When should I repeat these tests?",
  track: "Which of these results would you like me to keep tracking?",
  other: "Are there any other tests you would like me to have done?",
} as const;

export function selectQuestions(input: { anyOutsideRange: boolean; anyChanged: boolean; anyEvents: boolean }): string[] {
  const q = DOCTOR_QUESTIONS;
  return [
    ...(input.anyOutsideRange ? [q.outside] : []),
    ...(input.anyChanged ? [q.changed] : []),
    ...(input.anyEvents ? [q.events] : []),
    q.repeat,
    q.track,
    q.other,
  ].slice(0, 5);
}
