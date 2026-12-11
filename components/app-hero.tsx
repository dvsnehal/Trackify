import Link from "next/link";
import { Icon } from "./icon";

type P = { id: string; display_name: string; relation_to_owner: string };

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
          </Link>
        );
      })}
      <Link href="/profiles/new" className="flex min-h-12 shrink-0 items-center gap-1.5 rounded-full border-2 border-white/40 px-4 font-semibold text-white hover:border-white"><Icon name="plus" size={18} />Add person</Link>
      <Link href="/settings" aria-label="Settings" className="ml-auto grid size-12 shrink-0 place-items-center rounded-full text-white hover:bg-petrol-2"><Icon name="settings" size={24} /></Link>
    </nav>
  );
}

// Compact section switch for one person: replaces the big stacked Timeline / Doctor sheet buttons.
export function ProfileTabs({ profileId, current }: { profileId: string; current: "trends" | "timeline" | "doctor" }) {
  const tabs = [["trends", "Trends", ""], ["timeline", "Timeline", "/timeline"], ["doctor", "Doctor sheet", "/doctor"]] as const;
  return (
    <nav aria-label="Sections" className="no-print -mx-4 flex gap-1 overflow-x-auto border-b border-line px-4 md:mx-0 md:px-0">
      {tabs.map(([id, label, path]) => (
        <Link key={id} href={`/p/${profileId}${path}`} aria-current={id === current ? "page" : undefined}
          className={`flex min-h-11 shrink-0 items-center border-b-[3px] px-3 font-semibold ${id === current ? "border-petrol text-ink" : "border-transparent text-muted hover:text-ink"}`}>
          {label}
        </Link>
      ))}
    </nav>
  );
}
