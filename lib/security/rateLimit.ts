import "server-only";
import { headers } from "next/headers";
import { createAdminClient } from "@/lib/supabase/admin";
import { errorCode, log } from "./log";

// Per-user and per-IP fixed windows on a Postgres counter (free). Fails CLOSED: if the counter
// cannot be reached, the expensive action is refused.
export const LIMITS = {
  upload: { max: 20, windowSeconds: 3600 },
  ai: { max: 30, windowSeconds: 3600 },
  invite: { max: 10, windowSeconds: 3600 },
  export: { max: 5, windowSeconds: 3600 },
  signin: { max: 10, windowSeconds: 900 },
} as const;

export async function clientIp(): Promise<string> {
  const h = await headers();
  return h.get("x-forwarded-for")?.split(",")[0]?.trim() || h.get("x-real-ip") || "unknown";
}

export async function underRateLimit(action: keyof typeof LIMITS, userId: string | null): Promise<boolean> {
  const { max, windowSeconds } = LIMITS[action];
  const admin = createAdminClient();
  const keys = [`${action}:ip:${await clientIp()}`, ...(userId ? [`${action}:user:${userId}`] : [])];
  for (const key of keys) {
    // IPs are shared (mobile carriers, offices), so the per-IP ceiling is looser than per-user.
    const limit = key.includes(":ip:") ? max * 5 : max;
    const { data, error } = await admin.rpc("rate_limit_hit", { p_key: key, p_max: limit, p_window_seconds: windowSeconds });
    if (error) {
      log("rate_limit_error", { code: errorCode(error) });
      return false;
    }
    if (!data) return false;
  }
  return true;
}
