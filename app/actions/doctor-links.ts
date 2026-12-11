"use server";

import { createHash, randomBytes } from "node:crypto";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { buildSheet } from "@/app/(app)/p/[profileId]/doctor/sheet";
import { audit } from "@/lib/security/audit";
import { getContext } from "@/lib/supabase/context";
import { ERRORS } from "@/lib/strings";
import type { Json } from "@/lib/supabase/database.types";

export type DoctorLinkState = { error?: string; link?: string } | null;

const schema = z.object({
  profile_id: z.uuid(),
  from: z.iso.date(),
  to: z.iso.date(),
  t: z.array(z.string().max(120)).min(1).max(200),
});

// The sheet is rebuilt here, as the user and under RLS, and stored as a snapshot: the doctor
// sees exactly what the user saw, confirmed values only, and never reads the live database.
export async function createDoctorLink(_prev: DoctorLinkState, data: FormData): Promise<DoctorLinkState> {
  const parsed = schema.safeParse({ profile_id: data.get("profile_id"), from: data.get("from"), to: data.get("to"), t: data.getAll("t") });
  if (!parsed.success) return { error: ERRORS.generic };
  const ctx = await getContext();
  const profile = ctx.profiles.find((p) => p.id === parsed.data.profile_id);
  if (!profile) return { error: ERRORS.generic };
  const { data: sheet } = await buildSheet(ctx.supabase, profile, parsed.data);
  if (!sheet.series.length) return { error: "There is nothing to share for these dates." };
  const token = randomBytes(24).toString("hex"); // shown once; only its hash is stored
  const { data: row, error } = await ctx.supabase.from("doctor_links").insert({
    profile_id: profile.id, token_hash: createHash("sha256").update(token).digest("hex"), snapshot: sheet as unknown as NonNullable<Json>,
  }).select("id").single();
  if (error || !row) return { error: "We couldn't create a link. You may not have permission to share this person's results." };
  await audit(ctx.supabase, { org_id: profile.org_id, action: "doctor_link_created", entity_type: "doctor_link", entity_id: row.id });
  revalidatePath(`/p/${profile.id}/doctor`);
  return { link: `${process.env.NEXT_PUBLIC_SITE_URL ?? "http://127.0.0.1:3000"}/d/${token}` };
}

export async function revokeDoctorLink(data: FormData): Promise<void> {
  const id = z.uuid().safeParse(data.get("id"));
  const profileId = z.uuid().safeParse(data.get("profile_id"));
  if (!id.success || !profileId.success) return;
  const ctx = await getContext();
  const profile = ctx.profiles.find((p) => p.id === profileId.data);
  const { error, count } = await ctx.supabase.from("doctor_links").delete({ count: "exact" }).eq("id", id.data).eq("profile_id", profileId.data);
  if (error) throw new Error(ERRORS.generic);
  if (count && profile) await audit(ctx.supabase, { org_id: profile.org_id, action: "doctor_link_revoked", entity_type: "doctor_link", entity_id: id.data });
  revalidatePath(`/p/${profileId.data}/doctor`);
}
