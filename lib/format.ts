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
