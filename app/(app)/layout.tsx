import { redirect } from "next/navigation";
import { getContext } from "@/lib/supabase/context";

// Every screen in this group needs a signed-in user who has accepted the current consent (§6).
export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const ctx = await getContext();
  if (!ctx.hasConsent) redirect("/consent");
  return children;
}
