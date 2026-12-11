import Link from "next/link";
import { Icon } from "./icon";

type P = { id: string; display_name: string; relation_to_owner: string; waiting?: number };

// The profile switcher: big, obvious, at the top of every profile screen (§8.7).
export function ProfileSwitcher({ profiles, activeId }: { profiles: P[]; activeId?: string }) {
  return (
    <nav aria-label="People" className="-mx-4 flex items-center gap-2 overflow-x-auto px-4 py-1 md:mx-0 md:px-0">
      {profiles.map((p) => {
        const active = p.id === activeId;
        return (
          <Link key={p.id} href={`/p/${p.id}`} aria-current={active ? "page" : undefined}
            className={`flex min-h-12 shrink-0 items-center gap-2 rounded-full py-1 pl-1 pr-4 font-semibold transition-transform active:scale-[0.98] ${active ? "bg-white text-ink" : "bg-petrol-2 text-white hover:brightness-110"}`}>
            <span aria-hidden="true" className={`grid size-10 place-items-center rounded-full font-display font-bold ${active ? "bg-sun" : "bg-petrol"}`}>{p.display_name.trim().charAt(0).toUpperCase()}</span>
            {p.display_name.split(" ")[0]}
            {!!p.waiting && <span className="grid min-w-6 place-items-center rounded-full bg-sun px-1.5 text-sm font-bold text-ink"><span aria-hidden="true">{p.waiting}</span><span className="sr-only">, {p.waiting} {p.waiting === 1 ? "report" : "reports"} to check</span></span>}
          </Link>
        );
      })}
      <Link href="/profiles/new" className="flex min-h-12 shrink-0 items-center gap-1.5 rounded-full border-2 border-white/40 px-4 font-semibold text-white hover:border-white"><Icon name="plus" size={18} />Add person</Link>
      <Link href="/settings" aria-label="Settings" className="ml-auto grid size-12 shrink-0 place-items-center rounded-full text-white hover:bg-petrol-2"><Icon name="settings" size={24} /></Link>
    </nav>
  );
}

// Panel ruling M8: Today · Results · Doctor sheet. A bottom bar on phones (thumb reach), top tabs
// from md up. Timeline (and later Medicines) are views inside Results: see ResultsViews.
export type Section = "today" | "results" | "doctor";
export function ProfileTabs({ profileId, current }: { profileId: string; current: Section }) {
  const tabs = [["today", "Today", "", "home"], ["results", "Results", "/results", "chart"], ["doctor", "Doctor sheet", "/doctor", "print"]] as const;
  return (
    <nav aria-label="Sections" className="no-print fixed inset-x-0 bottom-0 z-30 border-t border-line bg-white pb-[env(safe-area-inset-bottom)] md:static md:z-auto md:border-b md:border-t-0 md:bg-transparent md:pb-0">
      <ul className="mx-auto grid max-w-[1080px] grid-cols-3 md:flex md:gap-1">
        {tabs.map(([id, label, path, icon]) => (
          <li key={id}>
            <Link href={`/p/${profileId}${path}`} aria-current={id === current ? "page" : undefined}
              className={`flex min-h-14 flex-col items-center justify-center gap-0.5 text-xs font-semibold md:min-h-11 md:flex-row md:border-b-[3px] md:px-3 md:text-base ${id === current ? "text-petrol md:border-petrol md:text-ink" : "text-muted hover:text-ink md:border-transparent"}`}>
              <Icon name={icon} size={22} className="md:hidden" />{label}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}

// Views inside Results.
export function ResultsViews({ profileId, current }: { profileId: string; current: "trends" | "timeline" }) {
  const views = [["trends", "Trends", "/results"], ["timeline", "Timeline", "/results/timeline"]] as const;
  return (
    <nav aria-label="Results views" className="no-print flex gap-2">
      {views.map(([id, label, path]) => (
        <Link key={id} href={`/p/${profileId}${path}`} aria-current={id === current ? "page" : undefined}
          className={`flex min-h-10 items-center rounded-full border-2 px-4 text-sm font-semibold ${id === current ? "border-ink bg-ink text-white" : "border-track hover:border-ink"}`}>{label}</Link>
      ))}
    </nav>
  );
}
