// The only logger the app uses (§6: no health data in logs). It accepts an event name and a small
// set of whitelisted, non-health fields. Anything else is dropped, so a careless call cannot leak.
const ALLOWED = new Set([
  "report_id", "profile_id", "org_id", "user_id", "status", "code", "provider", "model",
  "prompt_version", "latency_ms", "input_tokens", "output_tokens", "attempt", "pages", "bytes", "count",
]);

export type LogFields = Record<string, string | number | boolean | null | undefined>;

export function redactFields(fields: LogFields): LogFields {
  const out: LogFields = {};
  for (const [k, v] of Object.entries(fields)) {
    if (!ALLOWED.has(k)) continue;
    out[k] = typeof v === "string" && v.length > 80 ? v.slice(0, 80) : v;
  }
  return out;
}

// Error messages can quote input (a zod error may echo a value), so only the error's class name
// and an optional code are logged, never its message.
export function errorCode(e: unknown): string {
  if (e && typeof e === "object") {
    const code = (e as { code?: unknown }).code;
    if (typeof code === "string" && /^[\w.-]{1,40}$/.test(code)) return code;
    return e.constructor?.name ?? "Error";
  }
  return "Error";
}

export function log(event: string, fields: LogFields = {}): void {
  console.log(JSON.stringify({ event, ...redactFields(fields) }));
}
