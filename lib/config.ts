import "server-only";
import { z } from "zod";

const bool = z.enum(["true", "false"]).default("false").transform((v) => v === "true");

const schema = z.object({
  NEXT_PUBLIC_SUPABASE_URL: z.url(),
  NEXT_PUBLIC_SUPABASE_ANON_KEY: z.string().min(1),
  SUPABASE_SERVICE_ROLE_KEY: z.string().min(1),
  NEXT_PUBLIC_SITE_URL: z.url().default("http://127.0.0.1:3000"),
  AI_PROVIDER: z.enum(["gemini", "mock"]).default("gemini"),
  AI_MODEL: z.string().min(1).default("gemini-3.5-flash-lite"),
  AI_API_KEY: z.string().default(""),
  AI_TIMEOUT_MS: z.coerce.number().int().positive().default(25000),
  AI_MAX_RETRIES: z.coerce.number().int().min(0).max(3).default(1),
  AI_PROVIDER_DATA_TRAINING: z.enum(["possible", "excluded"]).default("possible"),
  ALLOW_NON_FAMILY_SIGNUPS: bool,
});

export type Config = z.infer<typeof schema>;

export function parseConfig(env: Record<string, string | undefined>): Config {
  const c = schema.parse(env);
  // HARD GATE (BUILD_PROMPT §6): never open sign-ups while the AI provider may train on user data.
  if (c.ALLOW_NON_FAMILY_SIGNUPS && c.AI_PROVIDER_DATA_TRAINING === "possible") {
    throw new Error(
      "ALLOW_NON_FAMILY_SIGNUPS=true is not allowed while AI_PROVIDER_DATA_TRAINING=possible. See docs/PRODUCTION.md.",
    );
  }
  return c;
}

let cached: Config | undefined;
export function config(): Config {
  return (cached ??= parseConfig(process.env));
}

// No key -> mock provider, so the app runs offline at zero cost (§1A).
export function aiProviderName(c: Config = config()): "gemini" | "mock" {
  return c.AI_API_KEY ? c.AI_PROVIDER : "mock";
}
