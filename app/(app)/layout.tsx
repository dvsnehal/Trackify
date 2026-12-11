import { redirect } from "next/navigation";
import { AppBadge } from "@/components/register-sw";
import { getContext } from "@/lib/supabase/context";

// Every screen in this group needs a signed-in user who has accepted the current consent (§6).
export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const ctx = await getContext();
  if (!ctx.hasConsent) redirect("/consent");
  return <><AppBadge count={ctx.profiles.reduce((n, p) => n + p.waiting, 0)} />{children}</>;
}
