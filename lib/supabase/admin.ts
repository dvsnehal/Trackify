import "server-only";
import { createClient } from "@supabase/supabase-js";
import type { Database } from "./database.types";
import { config } from "@/lib/config";

// Service role: bypasses RLS. Allowed uses ONLY (§6): the rate limiter, the shared test-name
// cache, and account deletion. Never for user-initiated reads.
export function createAdminClient() {
  const c = config();
  return createClient<Database>(c.NEXT_PUBLIC_SUPABASE_URL, c.SUPABASE_SERVICE_ROLE_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}
