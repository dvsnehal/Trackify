"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getContext } from "@/lib/supabase/context";
import { todayIST } from "@/lib/format";
import { ERRORS, EVENT_TYPES } from "@/lib/strings";
import type { FormState } from "@/components/forms";

// Treatment timeline (§8.8): the app only records what the person enters. It never suggests
// events, doses or medicines.
const MEDICINE_TYPES = ["medication_started", "dose_changed", "medication_stopped", "supplement_started", "supplement_stopped"];
const schema = z.object({
  profile_id: z.uuid(),
  event_date: z.iso.date().refine((d) => d <= todayIST(), "The date is in the future. Please check it."),
  type: z.enum(Object.keys(EVENT_TYPES) as [keyof typeof EVENT_TYPES, ...(keyof typeof EVENT_TYPES)[]]),
  medicine: z.string().trim().max(80),
  dose: z.string().trim().max(40),
  label: z.string().trim().max(80),
  notes: z.string().trim().max(500),
}).transform((v) => {
  const medicine = MEDICINE_TYPES.includes(v.type) ? v.medicine || null : null;
  // A medicine note needs no separate text: "Thyroxine 50 mcg" is shown on the charts.
  const label = v.label || (medicine ? `${medicine}${v.dose ? ` ${v.dose}` : ""}`.slice(0, 80) : "");
  return { ...v, medicine, dose: medicine ? v.dose || null : null, label };
}).refine((v) => v.label, "Please write a short note, such as \"Dose changed\", or the medicine's name.");

export async function saveEvent(_prev: FormState, data: FormData): Promise<FormState> {
  const parsed = schema.safeParse({
    profile_id: data.get("profile_id"), event_date: data.get("event_date") ?? "", type: data.get("type"),
    medicine: data.get("medicine") ?? "", dose: data.get("dose") ?? "", label: data.get("label") ?? "", notes: data.get("notes") ?? "",
  });
  if (!parsed.success) return { error: parsed.error.issues[0].message.startsWith("Invalid") ? "Please choose a date and write a short note." : parsed.error.issues[0].message };
  const ctx = await getContext();
  const id = z.uuid().safeParse(data.get("id"));
  const fields = { ...parsed.data, notes: parsed.data.notes || null };
  const { error, count } = id.success
    ? await ctx.supabase.from("treatment_events").update(fields, { count: "exact" }).eq("id", id.data).eq("profile_id", fields.profile_id)
    : await ctx.supabase.from("treatment_events").insert(fields, { count: "exact" });
  if (error || !count) return { error: "We couldn't save that. You may not have permission to change this person's timeline." };
  revalidatePath(`/p/${fields.profile_id}`, "layout");
  return { ok: id.success ? "Saved." : "Added to the timeline." };
}

export async function deleteEvent(data: FormData): Promise<void> {
  const id = z.uuid().safeParse(data.get("id"));
  const profileId = z.uuid().safeParse(data.get("profile_id"));
  if (!id.success || !profileId.success) return;
  const ctx = await getContext();
  const { error } = await ctx.supabase.from("treatment_events").delete().eq("id", id.data).eq("profile_id", profileId.data);
  if (error) throw new Error(ERRORS.generic);
  revalidatePath(`/p/${profileId.data}`, "layout");
}
