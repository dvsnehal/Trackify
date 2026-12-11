"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import type { FormState } from "@/components/forms";
import { getContext } from "@/lib/supabase/context";
import { createClient } from "@/lib/supabase/server";
import { ERRORS } from "@/lib/strings";

// Panel M6. The database functions check who may do what (owner or whoever added the person) and
// write the audit rows; these actions only validate input and refresh the screens.

export type ConsentLinkState = { error?: string; link?: string } | null;

export async function requestPatientConsent(_prev: ConsentLinkState, data: FormData): Promise<ConsentLinkState> {
  const id = z.uuid().safeParse(data.get("profile_id"));
  if (!id.success) return { error: ERRORS.generic };
  const ctx = await getContext();
  const { data: token, error } = await ctx.supabase.rpc("request_patient_consent", { p_profile: id.data });
  if (error || !token) return { error: "We couldn't create a link. Only the account owner or whoever added this person can ask." };
  return { link: `${process.env.NEXT_PUBLIC_SITE_URL ?? "http://127.0.0.1:3000"}/allow/${token}` };
}

export async function attestPatientConsent(_prev: FormState, data: FormData): Promise<FormState> {
  const id = z.uuid().safeParse(data.get("profile_id"));
  if (!id.success) return { error: ERRORS.generic };
  if (data.get("attest") !== "yes") return { error: "Please tick the box to confirm." };
  const ctx = await getContext();
  const { error } = await ctx.supabase.rpc("attest_patient_consent", { p_profile: id.data });
  if (error) return { error: "We couldn't record that. Only the account owner or whoever added this person can confirm." };
  revalidatePath(`/p/${id.data}`, "layout");
  return { ok: "Recorded. Caregivers you invited can now see this person's reports." };
}

export async function pausePatientConsent(data: FormData): Promise<void> {
  const id = z.uuid().safeParse(data.get("profile_id"));
  if (!id.success) return;
  const ctx = await getContext();
  const { error } = await ctx.supabase.rpc("pause_patient_consent", { p_profile: id.data });
  if (error) throw new Error(ERRORS.generic);
  revalidatePath(`/p/${id.data}`, "layout");
}

// The person's side: no account needed. The token in the link is the only proof.
export async function givePatientConsent(_prev: FormState, data: FormData): Promise<FormState> {
  const token = z.string().regex(/^[0-9a-f]{48}$/).safeParse(data.get("token"));
  if (!token.success) return { error: "This link doesn't work. Please ask for a new one." };
  const supabase = await createClient();
  const { error } = await supabase.rpc("give_patient_consent", { p_token: token.data });
  if (error) return { error: "This link has already been used or has expired. Please ask for a new one." };
  return { ok: "Thank you. Your family caregivers can now see your reports. You can change your mind at any time by asking the person who added you." };
}
