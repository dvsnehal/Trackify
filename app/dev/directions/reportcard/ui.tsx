import { Bitter, Public_Sans } from "next/font/google";
import { DISCLAIMER, profiles } from "../data";

const slab = Bitter({ subsets: ["latin"], variable: "--font-rc-slab" });
const sans = Public_Sans({ subsets: ["latin"], variable: "--font-rc-sans" });

export const vars = {
  "--bg": "#FFFFFF", "--ink": "#111A2B", "--muted": "#4A5568", "--line": "#C9CFD9", "--soft": "#F1F3F6",
  "--gold": "#F5B300", "--gold-soft": "#FFF1C2", "--above": "#8A4B00", "--below": "#1D5BA6",
} as React.CSSProperties;

export const chartTheme = {
  line: "#111A2B", band: "#FFF1C2", bandEdge: "#8A6A00", grid: "#E3E7ED", text: "#4A5568", surface: "#FFFFFF",
  event: "#1D5BA6", font: "var(--font-rc-sans)", pointRadius: 5,
};

export const slabFont = "font-[family-name:var(--font-rc-slab)]";
export const focus = "focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[var(--below)]";
export const primaryBtn = `inline-flex min-h-[54px] items-center justify-center gap-2 rounded-[3px] bg-[var(--ink)] px-6 text-[17px] font-bold text-white shadow-[inset_0_-4px_0_var(--gold)] transition-transform duration-150 hover:bg-[#1d2a44] active:translate-y-px ${focus}`;
export const secondaryBtn = `inline-flex min-h-[48px] items-center justify-center gap-2 rounded-[3px] border-2 border-[var(--ink)] px-4 text-[16px] font-bold hover:bg-[var(--soft)] active:translate-y-px ${focus}`;

export function Shell({ children }: { children: React.ReactNode }) {
  return (
    <div style={vars} className={`${slab.variable} ${sans.variable} min-h-dvh bg-[var(--bg)] font-[family-name:var(--font-rc-sans)] text-[var(--ink)] [font-variant-numeric:tabular-nums] selection:bg-[var(--gold)]`}>
      <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:left-3 focus:top-3 focus:z-50 focus:bg-[var(--ink)] focus:px-4 focus:py-3 focus:text-white">Skip to content</a>
      <header className="border-b-[3px] border-[var(--ink)] bg-[var(--soft)]">
        <div className="mx-auto flex max-w-[1120px] items-end justify-between gap-4 px-4 pt-4 md:px-8">
          {/* file-divider tabs: one per person */}
          <nav aria-label="People" className="flex gap-1 overflow-x-auto">
            {profiles.map((p, i) => (
              <a key={p.id} href="#" aria-current={i === 0 ? "true" : undefined}
                className={`flex min-h-12 shrink-0 items-center rounded-t-[4px] border-x-[3px] border-t-[3px] px-4 text-[16px] font-bold ${i === 0 ? "translate-y-[3px] border-[var(--ink)] bg-white pb-[3px]" : "border-transparent text-[var(--muted)] hover:text-[var(--ink)]"} ${focus}`}>
                {p.name.split(" ")[0]}
              </a>
            ))}
          </nav>
          <p className={`${slabFont} hidden pb-3 text-[18px] font-bold md:block`}>Report Tracker</p>
        </div>
      </header>
      <main id="main" className="mx-auto max-w-[1120px] px-4 pb-10 pt-7 md:px-8 md:pt-10">{children}</main>
      <footer className="mx-auto max-w-[1120px] border-t border-[var(--line)] px-4 py-5 text-[14px] leading-relaxed text-[var(--muted)] md:px-8">{DISCLAIMER}</footer>
    </div>
  );
}
