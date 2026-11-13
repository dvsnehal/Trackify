import Link from "next/link";
import { Hanken_Grotesk } from "next/font/google";
import { Icon } from "../icons";
import { DISCLAIMER, positionWords, profiles, type Latest } from "../data";

const sans = Hanken_Grotesk({ subsets: ["latin"], variable: "--font-ledger" });

export const vars = {
  "--bg": "#F6F7F5", "--surface": "#FFFFFF", "--ink": "#15211C", "--muted": "#55635C", "--line": "#DCE1DD",
  "--accent": "#0B6B4D", "--accent-ink": "#FFFFFF", "--above": "#8A4B00", "--below": "#1D5BA6", "--attn": "#FFF6E5",
} as React.CSSProperties;

export const chartTheme = {
  line: "#15211C", band: "#E3EFE9", bandEdge: "#0B6B4D", grid: "#E7EBE8", text: "#55635C", surface: "#FFFFFF",
  event: "#8A4B00", font: "var(--font-ledger)",
};

const nav = [
  { href: "/dev/directions/ledger", label: "Results" },
  { href: "/dev/directions/ledger/trend", label: "Timeline" },
  { href: "/dev/directions/ledger/confirm", label: "Doctor sheet" },
];

export function Shell({ children, active = "Results" }: { children: React.ReactNode; active?: string }) {
  return (
    <div style={vars} className={`${sans.variable} min-h-dvh bg-[var(--bg)] font-[family-name:var(--font-ledger)] text-[var(--ink)] [font-variant-numeric:tabular-nums] selection:bg-[var(--accent)] selection:text-white`}>
      <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:left-3 focus:top-3 focus:z-50 focus:rounded focus:bg-[var(--ink)] focus:px-4 focus:py-3 focus:text-white">Skip to content</a>
      <div className="mx-auto flex max-w-[1180px]">
        <aside className="sticky top-0 hidden h-dvh w-[248px] shrink-0 flex-col border-r border-[var(--line)] px-5 py-7 lg:flex">
          <p className="text-[19px] font-bold tracking-tight">Report Tracker</p>
          <p className="mt-8 text-[13px] font-semibold text-[var(--muted)]">People</p>
          <ul className="mt-2 space-y-1">
            {profiles.map((p, i) => (
              <li key={p.id}>
                <a href="#" aria-current={i === 0 ? "true" : undefined} className={`flex min-h-12 items-center justify-between rounded-md px-3 text-[16px] ${i === 0 ? "bg-[var(--ink)] font-semibold text-white" : "hover:bg-[var(--line)]"}`}>
                  {p.name}<span className={`text-[13px] ${i === 0 ? "text-white/75" : "text-[var(--muted)]"}`}>{p.relation}</span>
                </a>
              </li>
            ))}
          </ul>
          <nav aria-label="Sections" className="mt-8 space-y-1">
            {nav.map((n) => (
              <Link key={n.label} href={n.href} className={`flex min-h-12 items-center rounded-md px-3 text-[16px] hover:bg-[var(--line)] ${n.label === active ? "font-bold underline decoration-[var(--accent)] decoration-2 underline-offset-8" : ""}`}>{n.label}</Link>
            ))}
          </nav>
        </aside>
        <div className="min-w-0 flex-1">
          <header className="flex items-center justify-between border-b border-[var(--line)] px-4 py-2 lg:hidden">
            <button type="button" className="flex min-h-12 items-center gap-2 rounded-md pr-2 text-[18px] font-bold" aria-haspopup="listbox">
              Sunita Rao <Icon name="chevronDown" />
              <span className="sr-only">Switch person</span>
            </button>
            <a href="#" aria-label="Settings" className="grid size-12 place-items-center rounded-md hover:bg-[var(--line)]"><Icon name="settings" /></a>
          </header>
          <main id="main" className="px-4 pb-10 pt-6 lg:px-12 lg:pt-10">{children}</main>
          <footer className="border-t border-[var(--line)] px-4 py-5 text-[14px] leading-relaxed text-[var(--muted)] lg:px-12">{DISCLAIMER}</footer>
        </div>
      </div>
    </div>
  );
}

// Meaning is never colour alone: icon + words (§8.5).
export function Status({ l }: { l: Latest }) {
  if (!l.position) return <span className="text-[14px] text-[var(--muted)]">Range has several bands</span>;
  const color = l.position === "above" ? "text-[var(--above)]" : l.position === "below" ? "text-[var(--below)]" : "text-[var(--muted)]";
  const icon = l.position === "above" ? "up" : l.position === "below" ? "down" : "check";
  return (
    <span className={`inline-flex items-center gap-1 text-[14px] font-semibold ${color}`}>
      <Icon name={icon} size={16} />{positionWords[l.position]}
    </span>
  );
}

export const focus = "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]";
export const primaryBtn = `inline-flex min-h-[52px] items-center justify-center gap-2 rounded-md bg-[var(--accent)] px-6 text-[17px] font-bold text-white transition-transform duration-150 hover:bg-[#095a41] active:translate-y-px ${focus}`;
export const secondaryBtn = `inline-flex min-h-[48px] items-center justify-center gap-2 rounded-md border border-[var(--ink)] px-4 text-[16px] font-semibold hover:bg-[var(--line)] active:translate-y-px ${focus}`;
