// Accessibility check: node scripts/axe.mjs <path> ...   (dev server must be running)
import { chromium } from "@playwright/test";
import { AxeBuilder } from "@axe-core/playwright";

const base = process.env.BASE_URL ?? "http://127.0.0.1:3000";
const browser = await chromium.launch();
let failed = 0;
for (const width of [360, 1280]) {
  const page = await (await browser.newContext({ viewport: { width, height: 800 } })).newPage();
  for (const path of process.argv.slice(2)) {
    await page.goto(base + path, { waitUntil: "networkidle" });
    const { violations } = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21aa"]).analyze();
    failed += violations.length;
    console.log(`${width} ${path}: ${violations.length ? violations.map((v) => `${v.id} x${v.nodes.length} (${v.nodes[0].target})`).join("; ") : "no violations"}`);
  }
}
await browser.close();
process.exit(failed ? 1 : 0);
