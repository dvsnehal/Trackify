"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { safeNext } from "@/lib/supabase/context";
import { underRateLimit } from "@/lib/security/rateLimit";
import { errorCode, log } from "@/lib/security/log";
import { ERRORS } from "@/lib/strings";
import type { FormState } from "@/components/forms";

const emailSchema = z.email().max(254).transform((e) => e.trim().toLowerCase());

export type SignInState = (FormState & { step?: "code"; email?: string }) | null;

export async function requestCode(_prev: SignInState, data: FormData): Promise<SignInState> {
  const email = emailSchema.safeParse(data.get("email"));
  if (!email.success) return { error: "That doesn't look like an email address. Please check it." };
  if (!(await underRateLimit("signin", null, email.data))) return { error: ERRORS.rate_limited };
  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithOtp({
    email: email.data,
    options: { shouldCreateUser: true, emailRedirectTo: `${process.env.NEXT_PUBLIC_SITE_URL ?? "http://127.0.0.1:3000"}/auth/confirm` },
  });
  // Same answer whether or not the address is invited: do not reveal who has an account.
  if (error) log("signin_request_failed", { code: errorCode(error) });
  return { step: "code", email: email.data };
}

export async function verifyCode(_prev: SignInState, data: FormData): Promise<SignInState> {
  const email = emailSchema.safeParse(data.get("email"));
  const token = z.string().regex(/^\d{6}$/).safeParse(String(data.get("code") ?? "").replace(/\s/g, ""));
  if (!email.success) return { error: ERRORS.generic };
  if (!token.success) return { step: "code", email: email.data, error: "The code is 6 digits. Please check the email and try again." };
  if (!(await underRateLimit("signin", null, email.data))) return { step: "code", email: email.data, error: ERRORS.rate_limited };
  const supabase = await createClient();
  const { error } = await supabase.auth.verifyOtp({ email: email.data, token: token.data, type: "email" });
  if (error) {
    return { step: "code", email: email.data, error: "That code didn't work. It may have expired, or this email address may not have been invited yet. You can ask for a new code." };
  }
  redirect(safeNext(data.get("next")));
}

// The emailed link. Runs only when the person presses the button on /auth/confirm (a POST).
export async function confirmLink(_prev: FormState, data: FormData): Promise<FormState> {
  const tokenHash = z.string().min(10).max(200).safeParse(data.get("token_hash"));
  if (!tokenHash.success) return { error: "This sign-in link isn't valid. Please ask for a new code." };
  if (!(await underRateLimit("signin", null))) return { error: ERRORS.rate_limited };
  const supabase = await createClient();
  const { error } = await supabase.auth.verifyOtp({ token_hash: tokenHash.data, type: "email" });
  if (error) return { error: "This sign-in link has expired or was already used. Please ask for a new code." };
  redirect("/");
}

export async function signOut(): Promise<void> {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/sign-in");
}
