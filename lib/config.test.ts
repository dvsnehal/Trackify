import { describe, expect, it } from "vitest";
import { aiProviderName, parseConfig } from "./config";

const base = {
  NEXT_PUBLIC_SUPABASE_URL: "http://127.0.0.1:54321",
  NEXT_PUBLIC_SUPABASE_ANON_KEY: "anon",
  SUPABASE_SERVICE_ROLE_KEY: "service",
};

describe("config", () => {
  it("defaults are safe", () => {
    const c = parseConfig(base);
    expect(c.ALLOW_NON_FAMILY_SIGNUPS).toBe(false);
    expect(c.AI_PROVIDER_DATA_TRAINING).toBe("possible");
    expect(aiProviderName(c)).toBe("mock");
  });
  it("refuses open sign-ups while training is possible", () =>
    expect(() => parseConfig({ ...base, ALLOW_NON_FAMILY_SIGNUPS: "true" })).toThrow(/not allowed/));
  it("allows open sign-ups once training is excluded", () =>
    expect(parseConfig({ ...base, ALLOW_NON_FAMILY_SIGNUPS: "true", AI_PROVIDER_DATA_TRAINING: "excluded" }).ALLOW_NON_FAMILY_SIGNUPS).toBe(true));
  it("uses the real provider only when a key is present", () =>
    expect(aiProviderName(parseConfig({ ...base, AI_API_KEY: "k" }))).toBe("gemini"));
});
