// Locale rules (§3): dates DD MMM YYYY, numbers en-IN, timezone Asia/Kolkata.

const DATE = new Intl.DateTimeFormat("en-GB", { day: "2-digit", month: "short", year: "numeric", timeZone: "Asia/Kolkata" });
const MONTH = new Intl.DateTimeFormat("en-GB", { month: "short", year: "numeric", timeZone: "Asia/Kolkata" });
const NUMBER = new Intl.NumberFormat("en-IN", { maximumFractionDigits: 2 });

function toDate(d: string | Date): Date {
  // A bare yyyy-mm-dd is a calendar date, not an instant: pin it to noon IST so it never shifts a day.
  return typeof d === "string" && /^\d{4}-\d{2}-\d{2}$/.test(d) ? new Date(`${d}T12:00:00+05:30`) : new Date(d);
}

export function formatDate(d: string | Date | null | undefined): string {
  if (!d) return "";
  const date = toDate(d);
  return Number.isNaN(date.getTime()) ? "" : DATE.format(date);
}

export function formatMonth(d: string | Date): string {
  return MONTH.format(toDate(d));
}

export function formatNumber(n: number): string {
  return NUMBER.format(n);
}

export function todayIST(): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(new Date()); // yyyy-mm-dd
}

export function ageInYears(dateOfBirth: string, on: string = todayIST()): number {
  const [by, bm, bd] = dateOfBirth.split("-").map(Number);
  const [y, m, d] = on.split("-").map(Number);
  return y - by - (m < bm || (m === bm && d < bd) ? 1 : 0);
}
