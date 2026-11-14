"use server";

import { createHash, randomBytes } from "node:crypto";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { refreshSummaries } from "@/lib/reports/summary";
import { audit } from "@/lib/security/audit";
import { errorCode, log } from "@/lib/security/log";
import { underRateLimit } from "@/lib/security/rateLimit";
import { createAdminClient } from "@/lib/supabase/admin";
import { getContext, roleIn } from "@/lib/supabase/context";
import { removeFolder } from "@/lib/supabase/storage";
import { ERRORS } from "@/lib/strings";
import type { FormState } from "@/components/forms";

const same = (a: FormDataEntryValue | null, b: string) => String(a ?? "").trim().toLowerCase() === b.trim().toLowerCase();

// Deletes are permanent (§6): files first, then rows (cascades), each behind a typed confirmation.

export async function deleteReport(_prev: FormState, data: FormData): Promise<FormState> {
  const id = z.uuid().safeParse(data.get("id"));
  if (!id.success) return { error: ERRORS.generic };
  if (!same(data.get("confirm"), "delete")) return { error: "Type DELETE to confirm." };
  const ctx = await getContext();
  const { data: report } = await ctx.supabase.from("reports").select("id, org_id, profile_id, file_path").eq("id", id.data).maybeSingle();
  if (!report) return { error: ERRORS.generic };
  const removed = await ctx.supabase.storage.from("reports").remove([report.file_path]);
  if (removed.error) return { error: "We couldn't delete the file. You may not have permission to delete this report." };
  const { error, count } = await ctx.supabase.from("reports").delete({ count: "exact" }).eq("id", report.id);
  if (error || !count) return { error: "We couldn't delete this report. You may not have permission." };
  await audit(ctx.supabase, { org_id: report.org_id, action: "report_deleted", entity_type: "report", entity_id: report.id });
  await refreshSummaries(ctx.supabase, report.profile_id);
  revalidatePath("/", "layout");
  redirect(`/p/${report.profile_id}`);
}

export async function deleteProfile(_prev: FormState, data: FormData): Promise<FormState> {
  const id = z.uuid().safeParse(data.get("id"));
  if (!id.success) return { error: ERRORS.generic };
  const ctx = await getContext();
  const profile = ctx.profiles.find((p) => p.id === id.data);
  if (!profile) return { error: ERRORS.generic };
  if (roleIn(ctx, profile.org_id) !== "owner") return { error: "Only the account owner can delete a person." };
  if (!same(data.get("confirm"), profile.display_name)) return { error: `Type the name exactly (${profile.display_name}) to confirm.` };
  try {
    await removeFolder(ctx.supabase, `${profile.org_id}/${profile.id}`);
  } catch (e) {
    log("profile_delete_failed", { code: errorCode(e) });
    return { error: "We couldn't delete this person's files. Nothing was deleted. Please try again." };
  }
  const { error, count } = await ctx.supabase.from("profiles").delete({ count: "exact" }).eq("id", profile.id);
  if (error || !count) return { error: ERRORS.generic };
  await audit(ctx.supabase, { org_id: profile.org_id, action: "profile_deleted", entity_type: "profile", entity_id: profile.id });
  revalidatePath("/", "layout");
  redirect("/settings");
}

export async function deleteAccount(_prev: FormState, data: FormData): Promise<FormState> {
  if (!same(data.get("confirm"), "delete my account")) return { error: "Type DELETE MY ACCOUNT to confirm." };
  const ctx = await getContext();
  if (ctx.ownOrgId) {
    try {
      await removeFolder(ctx.supabase, ctx.ownOrgId);
    } catch (e) {
      log("account_delete_failed", { code: errorCode(e) });
      return { error: "We couldn't delete your files. Nothing was deleted. Please try again." };
    }
    // deleting the organisation cascades to profiles, reports, results, events, summaries, invites and its audit log
    const { error, count } = await ctx.supabase.from("organizations").delete({ count: "exact" }).eq("id", ctx.ownOrgId);
    if (error || !count) return { error: ERRORS.generic }; // never remove the sign-in while its data is still there
  }
  // Service role (§6 allowed use): only the admin API can remove the sign-in record itself.
  // This also removes the user's consents and their memberships of other people's organisations.
  const { error } = await createAdminClient().auth.admin.deleteUser(ctx.user.id);
  if (error) {
    log("account_delete_failed", { code: errorCode(error) });
    return { error: "Your reports were deleted, but we couldn't remove your sign-in. Please try again." };
  }
  await ctx.supabase.auth.signOut();
  redirect("/sign-in?deleted=1");
}

// --- Caregivers (§8.7) ---

const sha256 = (s: string) => createHash("sha256").update(s).digest("hex");
const INVITE_DAYS = 7;

export type InviteState = (FormState & { link?: string }) | null;

export async function createInvite(_prev: InviteState, data: FormData): Promise<InviteState> {
  const email = z.email().max(254).transform((e) => e.trim().toLowerCase()).safeParse(data.get("email"));
  if (!email.success) return { error: "That doesn't look like an email address. Please check it." };
  const ctx = await getContext();
  if (!ctx.ownOrgId) return { error: ERRORS.generic };
  if (email.data === ctx.user.email?.toLowerCase()) return { error: "That's your own address." };
  if (!(await underRateLimit("invite", ctx.user.id))) return { error: ERRORS.rate_limited };
  const token = randomBytes(32).toString("base64url"); // shown once; only its hash is stored
  const { data: row, error } = await ctx.supabase.from("caregiver_invites").insert({
    org_id: ctx.ownOrgId, email: email.data, role: "caregiver", token_hash: sha256(token), invited_by: ctx.user.id,
    expires_at: new Date(Date.now() + INVITE_DAYS * 86_400_000).toISOString(),
  }).select("id").single();
  if (error || !row) return { error: ERRORS.generic };
  await audit(ctx.supabase, { org_id: ctx.ownOrgId, action: "invite_created", entity_type: "caregiver_invite", entity_id: row.id });
  revalidatePath("/settings");
  return { ok: `Invitation created for ${email.data}.`, link: `${process.env.NEXT_PUBLIC_SITE_URL ?? "http://127.0.0.1:3000"}/invite/${token}` };
}

export async function revokeInvite(data: FormData): Promise<void> {
  const id = z.uuid().safeParse(data.get("id"));
  if (!id.success) return;
  const ctx = await getContext();
  const { data: row } = await ctx.supabase.from("caregiver_invites").update({ revoked_at: new Date().toISOString() }).eq("id", id.data).is("accepted_at", null).select("org_id").maybeSingle();
  if (row) await audit(ctx.supabase, { org_id: row.org_id, action: "invite_revoked", entity_type: "caregiver_invite", entity_id: id.data });
  revalidatePath("/settings");
}

export async function removeMember(data: FormData): Promise<void> {
  const userId = z.uuid().safeParse(data.get("user_id"));
  const ctx = await getContext();
  if (!userId.success || !ctx.ownOrgId) return;
  const { count } = await ctx.supabase.from("organization_members").delete({ count: "exact" }).eq("org_id", ctx.ownOrgId).eq("user_id", userId.data);
  if (count) await audit(ctx.supabase, { org_id: ctx.ownOrgId, action: "member_removed", entity_type: "user", entity_id: userId.data });
  revalidatePath("/settings");
}

export async function acceptInvite(_prev: FormState, data: FormData): Promise<FormState> {
  const token = z.string().min(20).max(100).safeParse(data.get("token"));
  if (!token.success) return { error: "This invitation link isn't valid." };
  const ctx = await getContext();
  const { error } = await ctx.supabase.rpc("accept_invite", { p_token: token.data });
  if (error) return { error: "This invitation can't be used. It may have expired, been cancelled, already been used, or been sent to a different email address than the one you signed in with." };
  revalidatePath("/", "layout");
  redirect("/");
}
