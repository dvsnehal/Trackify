import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import { createClient } from "./server";
import { CONSENT_VERSION } from "@/lib/strings";

// One verified lookup per request. Everything runs as the user, under RLS.
export const getUser = cache(async () => {
  const supabase = await createClient();
  const { data } = await supabase.auth.getUser();
  return data.user;
});

export async function requireUser() {
  const user = await getUser();
  if (!user) redirect("/sign-in");
  return user;
}

export const getContext = cache(async () => {
  const user = await requireUser();
  const supabase = await createClient();
  const [{ data: memberships }, { data: profiles }, { data: consent }, { data: waiting }] = await Promise.all([
    supabase.from("organization_members").select("org_id, role, organizations(type, plan)").eq("user_id", user.id),
    supabase.from("profiles").select("id, org_id, display_name, relation_to_owner, date_of_birth, sex, consent_state, created_by").order("created_at"),
    supabase.from("consents").select("id").eq("user_id", user.id).eq("consent_version", CONSENT_VERSION).is("withdrawn_at", null).limit(1),
    // Reports read but not yet checked: shown beside each person so none is forgotten (panel "pending nudges").
    supabase.from("reports").select("profile_id").in("status", ["needs_review", "failed", "unsupported"]),
  ]);
  const own = memberships?.find((m) => m.role === "owner" && m.organizations?.type === "personal");
  return {
    user,
    supabase,
    memberships: memberships ?? [],
    ownOrgId: own?.org_id ?? null,
    profiles: (profiles ?? []).map((p) => ({ ...p, waiting: (waiting ?? []).filter((r) => r.profile_id === p.id).length })),
    hasConsent: (consent?.length ?? 0) > 0,
  };
});

export function roleIn(ctx: Awaited<ReturnType<typeof getContext>>, orgId: string) {
  return ctx.memberships.find((m) => m.org_id === orgId)?.role ?? null;
}

// Only same-site paths: never redirect to a URL taken from a query string.
export function safeNext(next: unknown): string {
  return typeof next === "string" && /^\/(?!\/)[\w\-./?=&%]*$/.test(next) ? next : "/";
}

// Panel M6: the account owner and whoever added the person may manage consent and always see them.
export function isSteward(ctx: Awaited<ReturnType<typeof getContext>>, profile: { org_id: string; created_by: string | null }) {
  return roleIn(ctx, profile.org_id) === "owner" || profile.created_by === ctx.user.id;
}
