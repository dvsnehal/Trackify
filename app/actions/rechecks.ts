"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getContext } from "@/lib/supabase/context";
import { todayIST } from "@/lib/format";
import { ERRORS } from "@/lib/strings";
import type { FormState } from "@/components/forms";

// Panel ruling M4: a recheck date is only ever one the doctor gave or the person chose. The app
// never proposes an interval, and these forms offer no presets.
const schema = z.object({
  profile_id: z.uuid(),
  due_date: z.iso.date().refine((d) => d >= todayIST(), "That date has passed. Please choose a date from today on."),
  set_by: z.enum(["doctor", "me"]),
  note: z.string().trim().max(120),
});

export async function saveRecheck(_prev: FormState, data: FormData): Promise<FormState> {
  const parsed = schema.safeParse({ profile_id: data.get("profile_id"), due_date: data.get("due_date") ?? "", set_by: data.get("set_by"), note: data.get("note") ?? "" });
  if (!parsed.success) return { error: parsed.error.issues[0].message.startsWith("Invalid") ? "Please choose a date and who set it." : parsed.error.issues[0].message };
  const ctx = await getContext();
  const { error, count } = await ctx.supabase.from("recheck_plans").insert({ ...parsed.data, note: parsed.data.note || null }, { count: "exact" });
  if (error || !count) return { error: "We couldn't save that. You may not have permission to change this person's plans." };
  revalidatePath(`/p/${parsed.data.profile_id}`, "layout");
  return { ok: "Saved. It will show on Today as the date comes near." };
}

export async function deleteRecheck(data: FormData): Promise<void> {
  const id = z.uuid().safeParse(data.get("id"));
  const profileId = z.uuid().safeParse(data.get("profile_id"));
  if (!id.success || !profileId.success) return;
  const ctx = await getContext();
  const { error } = await ctx.supabase.from("recheck_plans").delete().eq("id", id.data).eq("profile_id", profileId.data);
  if (error) throw new Error(ERRORS.generic);
  revalidatePath(`/p/${profileId.data}`, "layout");
}
