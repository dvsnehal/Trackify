// Core design-system components (docs/DESIGN.md). Server-safe: no hooks, no client JS.
import Link from "next/link";
import type { ComponentProps, ReactNode } from "react";
import { Icon, type IconName } from "./icon";
import { DISCLAIMER, POSITION_WORDS } from "@/lib/strings";
import type { Position } from "@/lib/domain/trends";

const btnBase =
  "inline-flex items-center justify-center gap-2 rounded-full font-bold transition-transform duration-150 active:scale-[0.98] disabled:opacity-60 disabled:active:scale-100 aria-disabled:opacity-60";
const btnVariants = {
  primary: "min-h-14 bg-sun px-7 text-lg text-ink hover:brightness-95",
  secondary: "min-h-12 border-2 border-petrol px-5 text-base text-petrol hover:bg-surface",
  onDark: "min-h-12 border-2 border-white px-5 text-base text-white hover:bg-petrol-2",
  quiet: "min-h-12 px-4 text-base text-petrol underline decoration-2 underline-offset-4 hover:bg-surface",
  danger: "min-h-12 border-2 border-danger px-5 text-base text-danger hover:bg-[#fdf0f0]",
} as const;

type Variant = keyof typeof btnVariants;

export function buttonClass(variant: Variant = "primary", extra = ""): string {
  return `${btnBase} ${btnVariants[variant]} ${extra}`;
}

export function Button({ variant = "primary", icon, className = "", children, ...rest }:
  { variant?: Variant; icon?: IconName } & ComponentProps<"button">) {
  return (
    <button type="button" className={buttonClass(variant, className)} {...rest}>
      {icon && <Icon name={icon} />}
      {children}
    </button>
  );
}

export function ButtonLink({ variant = "primary", icon, className = "", children, ...rest }:
  { variant?: Variant; icon?: IconName } & ComponentProps<typeof Link>) {
  return (
    <Link className={buttonClass(variant, className)} {...rest}>
      {icon && <Icon name={icon} />}
      {children}
    </Link>
  );
}

export const inputClass =
  "min-h-13 w-full rounded-field border-2 border-track bg-white px-4 text-lg text-ink placeholder:text-muted focus:border-petrol";

// Every input has a visible label (§9). `hint` and `error` are wired up with aria-describedby.
export function Field({ label, name, id = name, hint, error, onDark = false, className = "", ...rest }:
  { label: string; name: string; hint?: string; error?: string; onDark?: boolean } & ComponentProps<"input">) {
  const describedBy = [hint && `${id}-hint`, error && `${id}-error`].filter(Boolean).join(" ") || undefined;
  return (
    <div className={className}>
      <label htmlFor={id} className={`mb-1 block text-sm font-semibold ${onDark ? "text-white/85" : "text-muted"}`}>{label}</label>
      <input id={id} name={name} className={inputClass} aria-describedby={describedBy} aria-invalid={error ? true : undefined} {...rest} />
      {hint && <p id={`${id}-hint`} className={`mt-1 text-sm ${onDark ? "text-white/85" : "text-muted"}`}>{hint}</p>}
      {error && <p id={`${id}-error`} className="mt-1 flex items-start gap-1.5 text-sm font-bold text-danger"><Icon name="alert" size={18} className="mt-0.5 shrink-0" />{error}</p>}
    </div>
  );
}

export function SelectField({ label, name, id = name, children, className = "", ...rest }:
  { label: string; name: string } & ComponentProps<"select">) {
  return (
    <div className={className}>
      <label htmlFor={id} className="mb-1 block text-sm font-semibold text-muted">{label}</label>
      <select id={id} name={name} className={inputClass} {...rest}>{children}</select>
    </div>
  );
}

// Meaning is never colour alone: icon + words (§8.5).
export function PositionTag({ position, onDark = false }: { position: Position | null; onDark?: boolean }) {
  if (!position) return null;
  const tone = onDark ? "text-white" : position === "above" ? "text-above" : position === "below" ? "text-below" : "text-within";
  return (
    <span className={`inline-flex items-center gap-1.5 text-sm font-bold ${tone}`}>
      <Icon name={position === "above" ? "up" : position === "below" ? "down" : "check"} size={18} />
      {POSITION_WORDS[position]}
    </span>
  );
}

// The signature element: where a value sits against the range printed on ITS OWN report (§5.3).
// Decorative: the same information is always given in words next to it.
export function Ruler({ value, low, high, onDark = false }: { value: number; low: number | null; high: number | null; onDark?: boolean }) {
  if (low === null && high === null) return null;
  const lo = low ?? Math.min(value, high!) * 0.4;
  const hi = high ?? Math.max(value, low!) * 1.6;
  const span = hi - lo || 1;
  const min = lo - span * 0.6;
  const max = hi + span * 0.6;
  const pct = (v: number) => Math.max(2, Math.min(98, ((v - min) / (max - min)) * 100));
  const from = low === null ? 0 : pct(lo);
  const to = high === null ? 100 : pct(hi);
  return (
    <div className="relative mt-3 h-5" aria-hidden="true">
      <div className={`absolute inset-x-0 top-[7px] h-1.5 rounded-full ${onDark ? "bg-white/20" : "bg-track"}`} />
      <div className={`absolute top-[7px] h-1.5 rounded-full ${onDark ? "bg-[#7fd1c6]" : "bg-within"}`} style={{ left: `${from}%`, width: `${to - from}%` }} />
      <div className={`absolute top-0 size-5 -translate-x-1/2 rounded-full border-[3px] shadow-[0_1px_3px_rgba(14,39,48,0.35)] ${onDark ? "border-petrol bg-sun" : "border-white bg-ink"}`} style={{ left: `${pct(value)}%` }} />
    </div>
  );
}

export function Block({ className = "", children }: { className?: string; children: ReactNode }) {
  return <div className={`rounded-block bg-surface p-5 ${className}`}>{children}</div>;
}

// Inline message: says what happened and what to do next (§9).
export function Notice({ tone = "info", children }: { tone?: "info" | "attention" | "error"; children: ReactNode }) {
  const styles = { info: "bg-surface text-ink", attention: "bg-sun-soft text-ink ring-2 ring-above", error: "bg-[#fdf0f0] text-ink ring-2 ring-danger" };
  return (
    <div role={tone === "error" ? "alert" : "status"} className={`flex items-start gap-3 rounded-block p-4 ${styles[tone]}`}>
      <Icon name={tone === "info" ? "check" : "alert"} className={`mt-0.5 shrink-0 ${tone === "error" ? "text-danger" : tone === "attention" ? "text-above" : "text-within"}`} />
      <div className="min-w-0">{children}</div>
    </div>
  );
}

export function EmptyState({ title, children, action }: { title: string; children: ReactNode; action?: ReactNode }) {
  return (
    <div className="rounded-block border-2 border-dashed border-track px-5 py-10">
      <h2 className="font-display text-2xl font-bold">{title}</h2>
      <div className="mt-2 max-w-[52ch] text-muted">{children}</div>
      {action && <div className="mt-6">{action}</div>}
    </div>
  );
}

export function Disclaimer({ className = "" }: { className?: string }) {
  return <p className={`text-sm leading-relaxed text-muted ${className}`}>{DISCLAIMER}</p>;
}

// Page frame: the petrol region owns the top of every screen and holds the title and main action.
export function Page({ hero, children, width = "max-w-[1080px]" }: { hero: ReactNode; children: ReactNode; width?: string }) {
  return (
    <div className="flex min-h-dvh flex-col">
      <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:left-3 focus:top-3 focus:z-50 focus:rounded-full focus:bg-sun focus:px-4 focus:py-3 focus:font-bold">Skip to content</a>
      <header className="no-print bg-petrol text-white">
        <div className={`mx-auto ${width} px-4 pb-8 pt-4 md:px-8 md:pb-10`}>{hero}</div>
      </header>
      <main id="main" className={`mx-auto w-full ${width} flex-1 px-4 pb-10 pt-7 md:px-8`}>{children}</main>
      <footer className={`mx-auto w-full ${width} px-4 pb-8 md:px-8`}><Disclaimer /></footer>
    </div>
  );
}

export function H1({ children }: { children: ReactNode }) {
  return <h1 className="font-display text-4xl font-bold leading-[1.05] text-balance md:text-5xl">{children}</h1>;
}

export function H2({ children, count, id }: { children: ReactNode; count?: number; id?: string }) {
  return (
    <h2 id={id} className="font-display text-xl font-bold text-balance">
      {children}
      {count !== undefined && <span className="text-muted"> {count}</span>}
    </h2>
  );
}
