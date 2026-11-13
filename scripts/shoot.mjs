// Screenshot helper: node scripts/shoot.mjs <outDir> <name>=<path> ...   (dev server must be running)
import { chromium } from "@playwright/test";

const [outDir, ...targets] = process.argv.slice(2);
const base = process.env.BASE_URL ?? "http://127.0.0.1:3000";
const browser = await chromium.launch();
for (const width of [360, 1280]) {
  const ctx = await browser.newContext({ viewport: { width, height: width === 360 ? 780 : 900 }, deviceScaleFactor: width === 360 ? 2 : 1, reducedMotion: "reduce" });
  const page = await ctx.newPage();
  const errors = [];
  page.on("console", (m) => m.type() === "error" && errors.push(m.text().slice(0, 200)));
  for (const t of targets) {
    const [name, path] = t.split("=");
    const res = await page.goto(base + path, { waitUntil: "networkidle" });
    await page.evaluate(() => document.fonts.ready);
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    await page.screenshot({ path: `${outDir}/${name}-${width}.png`, fullPage: true });
    console.log(`${name}-${width}: HTTP ${res.status()}${overflow > 0 ? ` SIDEWAYS SCROLL ${overflow}px` : ""}${errors.length ? ` console errors: ${errors.splice(0).join(" | ")}` : ""}`);
  }
  await ctx.close();
}
await browser.close();
