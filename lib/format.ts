// Locale rules (§3): dates DD MMM YYYY, numbers en-IN, timezone Asia/Kolkata.

// Hand-rolled month names: Intl's en-GB "short" gives "Sept", and the spec wants a strict MMM.
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const PARTS = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }); // yyyy-mm-dd in IST
const NUMBER = new Intl.NumberFormat("en-IN", { maximumFractionDigits: 2 });

function toDate(d: string | Date): Date {
  // A bare yyyy-mm-dd is a calendar date, not an instant: pin it to noon IST so it never shifts a day.
  return typeof d === "string" && /^\d{4}-\d{2}-\d{2}$/.test(d) ? new Date(`${d}T12:00:00+05:30`) : new Date(d);
}

export function formatDate(d: string | Date | null | undefined): string {
  if (!d) return "";
  const date = toDate(d);
  if (Number.isNaN(date.getTime())) return "";
  const [y, m, day] = PARTS.format(date).split("-");
  return `${day} ${MONTHS[Number(m) - 1]} ${y}`;
}

export function formatMonth(d: string | Date): string {
  const [y, m] = PARTS.format(toDate(d)).split("-");
  return `${MONTHS[Number(m) - 1]} ${y}`;
}

export function formatNumber(n: number): string {
  return NUMBER.format(n);
}

export function todayIST(): string {
  return PARTS.format(new Date());
}

export function ageInYears(dateOfBirth: string, on: string = todayIST()): number {
  const [by, bm, bd] = dateOfBirth.split("-").map(Number);
  const [y, m, d] = on.split("-").map(Number);
  return y - by - (m < bm || (m === bm && d < bd) ? 1 : 0);
}

// Elapsed-time fact (panel M4 allows these; it never says what is "due"). "3 months ago".
export function timeSince(date: string, today: string = todayIST()): string {
  const [y1, m1, d1] = date.split("-").map(Number);
  const [y2, m2, d2] = today.split("-").map(Number);
  const months = (y2 - y1) * 12 + (m2 - m1) - (d2 < d1 ? 1 : 0);
  if (date >= today) return "today";
  if (months < 1) return "less than a month ago";
  if (months < 24) return `${months} ${months === 1 ? "month" : "months"} ago`;
  return `${Math.floor(months / 12)} years ago`;
}

// Whole days from an ISO timestamp to today in India, for "waiting 3 days".
export function daysWaiting(iso: string, today: string = todayIST()): number {
  const day = new Date(Date.parse(iso) + 5.5 * 3_600_000).toISOString().slice(0, 10);
  return Math.max(0, Math.round((Date.parse(today) - Date.parse(day)) / 86_400_000));
}
