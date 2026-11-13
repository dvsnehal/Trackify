import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/supabase/database.types";
import { errorCode, log } from "./log";

export type AuditAction = Database["public"]["Tables"]["audit_log"]["Insert"]["action"];

// Who, what, when. Never values (§6). Runs as the user, so RLS checks membership.
export async function audit(
  supabase: SupabaseClient<Database>,
  entry: { org_id: string; action: string; entity_type: string; entity_id?: string | null },
): Promise<void> {
  const { data } = await supabase.auth.getUser();
  const { error } = await supabase.from("audit_log").insert({ ...entry, actor_user_id: data.user?.id ?? null });
  if (error) log("audit_failed", { code: errorCode(error), org_id: entry.org_id });
}
