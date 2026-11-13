"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getContext } from "@/lib/supabase/context";
import { audit } from "@/lib/security/audit";
import { errorCode, log } from "@/lib/security/log";
import { canAddProfile } from "@/lib/entitlements";
import { ageInYears, todayIST } from "@/lib/format";
import { CONSENT_VERSION, ERRORS, RELATIONS } from "@/lib/strings";
import type { FormState } from "@/components/forms";

export async function acceptConsent(_prev: FormState, data: FormData): Promise<FormState> {
  if (data.get("agree") !== "on") return { error: "Please tick the box to continue. If you'd rather not, you can sign out below." };
  const ctx = await getContext();
  const { error } = await ctx.supabase.from("consents").insert({ user_id: ctx.user.id, consent_version: CONSENT_VERSION });
  if (error) {
    log("consent_failed", { code: errorCode(error) });
    return { error: ERRORS.generic };
  }
  if (ctx.ownOrgId) await audit(ctx.supabase, { org_id: ctx.ownOrgId, action: "consent_accepted", entity_type: "consent" });
  redirect("/");
}

// Withdrawing stops processing (uploads are refused without consent) and offers deletion (§6).
export async function withdrawConsent(): Promise<void> {
  const ctx = await getContext();
  await ctx.supabase.from("consents").update({ withdrawn_at: new Date().toISOString() }).eq("user_id", ctx.user.id).is("withdrawn_at", null);
  if (ctx.ownOrgId) await audit(ctx.supabase, { org_id: ctx.ownOrgId, action: "consent_withdrawn", entity_type: "consent" });
  redirect("/consent?withdrawn=1");
}

const profileSchema = z.object({
  display_name: z.string().trim().min(1, "Please enter a name.").max(80),
  relation_to_owner: z.enum(RELATIONS),
  date_of_birth: z.union([z.literal(""), z.iso.date()]).transform((v) => v || null),
  sex: z.union([z.literal(""), z.enum(["female", "male", "other"])]).transform((v) => v || null),
  guardian: z.boolean(),
});

function parseProfile(data: FormData) {
  return profileSchema.safeParse({
    display_name: data.get("display_name") ?? "",
    relation_to_owner: data.get("relation_to_owner") ?? "Self",
    date_of_birth: data.get("date_of_birth") ?? "",
    sex: data.get("sex") ?? "",
    guardian: data.get("guardian") === "on",
  });
}

// Children (§6, NEEDS LEGAL REVIEW): a profile under 18 needs a guardian attestation.
function guardianCheck(p: z.infer<typeof profileSchema>): { error?: string; attested_at: string | null } {
  if (p.date_of_birth && p.date_of_birth > todayIST()) return { error: "The date of birth is in the future. Please check it.", attested_at: null };
  const minor = p.date_of_birth !== null && ageInYears(p.date_of_birth) < 18;
  if (minor && !p.guardian) return { error: "This person is under 18. Please tick the box to confirm you are their parent or legal guardian.", attested_at: null };
  return { attested_at: minor ? new Date().toISOString() : null };
}

export async function createProfile(_prev: FormState, data: FormData): Promise<FormState> {
  const parsed = parseProfile(data);
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const guardian = guardianCheck(parsed.data);
  if (guardian.error) return { error: guardian.error };
  const ctx = await getContext();
  if (!ctx.ownOrgId) return { error: ERRORS.generic };
  const plan = { id: "free", max_profiles: null, max_reports_per_month: null }; // every org is on the free plan in v1
  if (!canAddProfile(plan, ctx.profiles.filter((p) => p.org_id === ctx.ownOrgId).length)) return { error: "Your plan doesn't allow more people." };
  const { guardian: _g, ...fields } = parsed.data;
  const { data: row, error } = await ctx.supabase.from("profiles")
    .insert({ ...fields, org_id: ctx.ownOrgId, guardian_attested_at: guardian.attested_at }).select("id").single();
  if (error || !row) {
    log("profile_create_failed", { code: errorCode(error) });
    return { error: ERRORS.generic };
  }
  await audit(ctx.supabase, { org_id: ctx.ownOrgId, action: "profile_created", entity_type: "profile", entity_id: row.id });
  redirect(`/p/${row.id}`);
}

export async function updateProfile(_prev: FormState, data: FormData): Promise<FormState> {
  const id = z.uuid().safeParse(data.get("id"));
  const parsed = parseProfile(data);
  if (!id.success) return { error: ERRORS.generic };
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const guardian = guardianCheck(parsed.data);
  if (guardian.error) return { error: guardian.error };
  const ctx = await getContext();
  const { guardian: _g, ...fields } = parsed.data;
  const { error, count } = await ctx.supabase.from("profiles")
    .update({ ...fields, guardian_attested_at: guardian.attested_at }, { count: "exact" }).eq("id", id.data);
  if (error || !count) return { error: "We couldn't save that. You may not have permission to edit this person." };
  revalidatePath("/", "layout");
  redirect(`/p/${id.data}`);
}

export async function setTextSize(data: FormData): Promise<void> {
  const size = data.get("size") === "large" ? "large" : "default";
  (await cookies()).set("text", size, { path: "/", maxAge: 60 * 60 * 24 * 365, sameSite: "lax", httpOnly: true });
  revalidatePath("/", "layout");
}

