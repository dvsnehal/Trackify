import { redirect } from "next/navigation";
import { getContext } from "@/lib/supabase/context";

export default async function Root() {
  const ctx = await getContext();
  redirect(ctx.profiles.length ? `/p/${ctx.profiles[0].id}` : "/profiles/new");
}
