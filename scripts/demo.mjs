// Fills the LOCAL app with the synthetic sample reports and takes screenshots of every main screen.
//   node scripts/demo.mjs            (needs `npx supabase start` and `npm run dev`)
// Signs in as owner@example.test (on the local allow-list). Safe to run again: it skips uploads
// that already exist. Screenshots go to docs/screenshots/app/.
import { chromium } from "@playwright/test";
import { mkdirSync } from "node:fs";

const BASE = "http://127.0.0.1:3000", MAIL = "http://127.0.0.1:54324/api/v1", EMAIL = "owner@example.test";
const OUT = "docs/screenshots/app";
mkdirSync(OUT, { recursive: true });

const newest = async () => (await (await fetch(`${MAIL}/search?query=${encodeURIComponent(`to:${EMAIL}`)}`)).json()).messages?.[0]?.ID ?? null;
async function signIn(page) {
  await page.goto(`${BASE}/sign-in`);
  if (!page.url().includes("/sign-in")) return;
  const before = await newest();
  await page.getByLabel("Your email address").fill(EMAIL);
  await page.getByRole("button", { name: "Email me a code" }).click();
  let code;
  for (let i = 0; i < 60 && !code; i++) {
    const id = await newest();
    if (id && id !== before) code = String((await (await fetch(`${MAIL}/message/${id}`)).json()).Text).match(/\b\d{6}\b/)?.[0];
    else await new Promise((r) => setTimeout(r, 250));
  }
  await page.getByLabel("6-digit code").fill(code);
  await page.getByRole("button", { name: "Sign in" }).click();
  await page.waitForURL((u) => !u.pathname.startsWith("/sign-in"));
}

const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 360, height: 780 }, deviceScaleFactor: 2, reducedMotion: "reduce" });
const page = await ctx.newPage();
await signIn(page);
const settle = () => page.waitForURL(/\/consent|\/profiles\/new|\/p\/[0-9a-f-]+$/);
await page.goto(BASE);
await settle();
if (page.url().includes("/consent")) {
  await page.getByLabel(/I understand and agree/).check();
  await page.getByRole("button", { name: "Agree and continue" }).click();
  await page.waitForURL(/\/profiles\/new|\/p\/[0-9a-f-]+$/);
}
if (page.url().includes("/profiles/new")) {
  await page.getByLabel("Name").fill("Kamala Iyer");
  await page.getByLabel("Who is this?").selectOption("Mother");
  await page.getByLabel("Date of birth (optional)").fill("1968-02-11");
  await page.getByRole("button", { name: "Continue" }).click();
  await page.waitForURL(/\/p\/[0-9a-f-]+$/);
}
const home = page.url().split("?")[0];

for (const f of ["S01", "S02", "S03", "S04", "S05", "S10"]) {
  await page.goto(`${home}/add`);
  const chooser = page.waitForEvent("filechooser");
  await page.getByRole("button", { name: "Choose a PDF" }).click();
  await (await chooser).setFiles(`fixtures/synthetic/${f}.pdf`);
  const outcome = await Promise.race([
    page.getByRole("heading", { name: "Do these match your report?" }).waitFor({ timeout: 40_000 }).then(() => "confirm"),
    page.getByText("You've already added this report").waitFor({ timeout: 40_000 }).then(() => "duplicate"),
  ]);
  if (outcome === "confirm" && f !== "S10") { // S10 is left unconfirmed, to show the Confirm screen
    await page.getByRole("button", { name: "These values are correct — Save" }).click();
    await page.getByText("Saved. These values now appear").waitFor();
  }
  console.log(`${f}: ${outcome}`);
}
await page.goto(`${home}/timeline`);
if (!(await page.locator("ol").getByText("Dose changed").count())) {
  await page.getByLabel("Date").first().fill("2025-08-12");
  await page.getByLabel("What happened").first().selectOption("dose_changed");
  await page.getByLabel("Short note (shown on charts)").first().fill("Dose changed");
  await page.getByRole("button", { name: "Add to timeline" }).click();
  await page.getByText("Added to the timeline.").waitFor();
}

await page.goto(home);
const tsh = await page.getByRole("link", { name: /TSH \(Thyroid/ }).first().getAttribute("href");
const pending = await page.getByRole("link", { name: /not saved yet/ }).first().getAttribute("href");
const shots = { home: home.replace(BASE, ""), trend: tsh, confirm: pending, timeline: `${home.replace(BASE, "")}/timeline`, doctor: `${home.replace(BASE, "")}/doctor?from=2025-01-01`, settings: "/settings", add: `${home.replace(BASE, "")}/add` };
for (const width of [360, 1280]) {
  const c = width === 360 ? ctx : await browser.newContext({ viewport: { width, height: 900 }, reducedMotion: "reduce", storageState: await ctx.storageState() });
  const p = width === 360 ? page : await c.newPage();
  for (const [name, path] of Object.entries(shots)) {
    if (!path) continue;
    await p.goto(BASE + path, { waitUntil: "networkidle" });
    await p.evaluate(() => document.fonts.ready);
    const overflow = await p.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    await p.screenshot({ path: `${OUT}/${name}-${width}.png`, fullPage: true });
    console.log(`${name}-${width}${overflow > 0 ? ` SIDEWAYS SCROLL ${overflow}px` : ""}`);
  }
}
await browser.close();
