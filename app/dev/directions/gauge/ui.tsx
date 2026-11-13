import { Bricolage_Grotesque, Figtree } from "next/font/google";
import { Icon } from "../icons";
import { DISCLAIMER, positionWords, type Latest, type Test } from "../data";

const display = Bricolage_Grotesque({ subsets: ["latin"], variable: "--font-gauge-display" });
const body = Figtree({ subsets: ["latin"], variable: "--font-gauge-body" });

export const vars = {
  "--petrol": "#0C3B4A", "--petrol-2": "#14505F", "--bg": "#FFFFFF", "--surface": "#F1F5F5", "--ink": "#0E2730", "--muted": "#4B6068",
  "--sun": "#F6BC45", "--within": "#0B6E66", "--band": "#BFE3DD", "--above": "#8F4700", "--below": "#1D5BA6", "--track": "#D5DEE0",
} as React.CSSProperties;

export const chartTheme = {
  line: "#0C3B4A", band: "#D9EFEB", bandEdge: "#0B6E66", grid: "#E6ECED", text: "#4B6068", surface: "#FFFFFF",
  event: "#8F4700", font: "var(--font-gauge-body)", pointRadius: 6.5,
};

export const displayFont = "font-[family-name:var(--font-gauge-display)]";
export const focus = "focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[var(--sun)]";
export const primaryBtn = `inline-flex min-h-[56px] items-center justify-center gap-2 rounded-full bg-[var(--sun)] px-7 text-[18px] font-bold text-[var(--ink)] transition-transform duration-150 hover:brightness-95 active:scale-[0.98] ${focus}`;
export const ghostBtn = `inline-flex min-h-[48px] items-center justify-center gap-2 rounded-full border-2 border-[var(--petrol)] px-5 text-[16px] font-bold text-[var(--petrol)] hover:bg-[var(--surface)] active:scale-[0.98] ${focus}`;

export function Shell({ hero, children }: { hero: React.ReactNode; children: React.ReactNode }) {
  return (
    <div style={vars} className={`${display.variable} ${body.variable} min-h-dvh bg-[var(--bg)] font-[family-name:var(--font-gauge-body)] text-[var(--ink)] selection:bg-[var(--sun)]`}>
      <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:left-3 focus:top-3 focus:z-50 focus:rounded-full focus:bg-[var(--sun)] focus:px-4 focus:py-3">Skip to content</a>
      <header className="bg-[var(--petrol)] text-white">
        <div className="mx-auto max-w-[1080px] px-4 pb-8 pt-4 md:px-8 md:pb-12">{hero}</div>
      </header>
      <main id="main" className="mx-auto max-w-[1080px] px-4 pb-10 pt-7 md:px-8">{children}</main>
      <footer className="mx-auto max-w-[1080px] px-4 pb-8 text-[14px] leading-relaxed text-[var(--muted)] md:px-8">{DISCLAIMER}</footer>
    </div>
  );
}

// The signature: where the value sits against the range printed on the report.
// The band is the report's own range; nothing here is a "standard" range.
export function Ruler({ t, value, dark = false }: { t: Test; value: number; dark?: boolean }) {
  if (t.refLow === null && t.refHigh === null) return null;
  const lo = t.refLow ?? Math.min(value, t.refHigh!) * 0.4;
  const hi = t.refHigh ?? Math.max(value, t.refLow!) * 1.6;
  const span = hi - lo;
  const min = lo - span * 0.6;
  const max = hi + span * 0.6;
  const pct = (v: number) => Math.max(2, Math.min(98, ((v - min) / (max - min)) * 100));
  const from = t.refLow === null ? 0 : pct(lo);
  const to = t.refHigh === null ? 100 : pct(hi);
  return (
    <div className="relative mt-3 h-5" aria-hidden="true">
      <div className={`absolute inset-x-0 top-[7px] h-[6px] rounded-full ${dark ? "bg-white/20" : "bg-[var(--track)]"}`} />
      <div className={`absolute top-[7px] h-[6px] rounded-full ${dark ? "bg-[#7FD1C6]" : "bg-[var(--within)]"}`} style={{ left: `${from}%`, width: `${to - from}%` }} />
      <div className={`absolute top-0 size-5 -translate-x-1/2 rounded-full border-[3px] ${dark ? "border-[var(--petrol)] bg-[var(--sun)]" : "border-white bg-[var(--ink)]"} shadow-[0_1px_3px_rgba(14,39,48,0.35)]`} style={{ left: `${pct(value)}%` }} />
    </div>
  );
}

export function Status({ l, dark = false }: { l: Latest; dark?: boolean }) {
  if (!l.position) return <span className={`text-[15px] ${dark ? "text-white/80" : "text-[var(--muted)]"}`}>The report gives several bands</span>;
  const tone = dark ? "text-white" : l.position === "above" ? "text-[var(--above)]" : l.position === "below" ? "text-[var(--below)]" : "text-[var(--within)]";
  return (
    <span className={`inline-flex items-center gap-1.5 text-[15px] font-bold ${tone}`}>
      <Icon name={l.position === "above" ? "up" : l.position === "below" ? "down" : "check"} size={18} />{positionWords[l.position]}
    </span>
  );
}
