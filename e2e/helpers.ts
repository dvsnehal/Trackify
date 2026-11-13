import { expect, type Page } from "@playwright/test";
import { AxeBuilder } from "@axe-core/playwright";
import { createClient } from "@supabase/supabase-js";

// Test-only admin client against the LOCAL stack: allow-lists a throwaway address and cleans up.
export const admin = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
  auth: { persistSession: false },
});

const MAIL = "http://127.0.0.1:54324/api/v1";

export async function freshEmail(prefix = "e2e"): Promise<string> {
  const email = `${prefix}-${Date.now()}-${Math.floor(Math.random() * 1e6)}@example.test`;
  // Repeated local test runs share one IP and would trip the app's own sign-in rate limit.
  await admin.from("rate_limits").delete().neq("key", "");
  const { error } = await admin.from("signup_allowlist").insert({ email });
  if (error) throw new Error(`allow-list insert failed: ${error.code}`);
  return email;
}

export async function deleteUser(email: string): Promise<void> {
  const { data } = await admin.auth.admin.listUsers({ perPage: 1000 });
  const user = data.users.find((u) => u.email === email);
  if (user) {
    await admin.from("organizations").delete().eq("created_by", user.id);
    await admin.auth.admin.deleteUser(user.id);
  }
  await admin.from("signup_allowlist").delete().eq("email", email);
}

async function newestMessageId(email: string): Promise<string | null> {
  const list = await (await fetch(`${MAIL}/search?query=${encodeURIComponent(`to:${email}`)}`)).json();
  return list.messages?.[0]?.ID ?? null;
}

// Waits for an email that arrived AFTER `previousId`, so a second sign-in never reuses an old code.
async function nextCode(email: string, previousId: string | null): Promise<string> {
  for (let i = 0; i < 60; i++) {
    const id = await newestMessageId(email);
    if (id && id !== previousId) {
      const msg = await (await fetch(`${MAIL}/message/${id}`)).json();
      const code = String(msg.Text ?? msg.HTML ?? "").match(/\b\d{6}\b/)?.[0];
      if (code) return code;
    }
    await new Promise((r) => setTimeout(r, 250));
  }
  throw new Error("no sign-in email arrived");
}

export async function signIn(page: Page, email: string): Promise<void> {
  await page.goto("/sign-in");
  const before = await newestMessageId(email);
  await page.getByLabel("Your email address").fill(email);
  await page.getByRole("button", { name: "Email me a code" }).click();
  await page.getByLabel("6-digit code").fill(await nextCode(email, before));
  await page.getByRole("button", { name: "Sign in" }).click();
}

export async function expectAccessible(page: Page): Promise<void> {
  const { violations } = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21aa"]).analyze();
  expect(violations.map((v) => `${v.id}: ${v.nodes[0]?.target}`)).toEqual([]);
}

export async function expectNoSidewaysScroll(page: Page): Promise<void> {
  expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
}
