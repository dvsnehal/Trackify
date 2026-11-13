import { describe, expect, it } from "vitest";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";

// §4.2: exactly one module may call an AI provider. This fails the build if any other file
// imports a provider SDK or a provider adapter.
function* sources(dir: string): Generator<string> {
  for (const name of readdirSync(dir)) {
    if (["node_modules", ".next", ".git", "test-results", "fixtures"].includes(name)) continue;
    const p = join(dir, name);
    if (statSync(p).isDirectory()) yield* sources(p);
    else if (/\.(ts|tsx|mts|mjs)$/.test(name)) yield p;
  }
}

describe("AI isolation", () => {
  const files = [...sources(".")].map((f) => ({ f: f.replace(/\\/g, "/"), text: readFileSync(f, "utf8") }));
  it("only lib/ai/providers imports an AI SDK", () => {
    const bad = files.filter(({ f, text }) => /from\s+["'](@google\/genai|openai|@anthropic-ai\/sdk)["']/.test(text) && !f.startsWith("lib/ai/providers/"));
    expect(bad.map((b) => b.f)).toEqual([]);
  });
  it("only aiService, scripts and unit tests import a provider adapter", () => {
    const allowed = ["lib/ai/aiService.ts", "lib/ai/providers/", "scripts/"]; // plus unit tests, which may use the mock
    const bad = files.filter(({ f, text }) => /from\s+["'][^"']*ai\/providers\/(gemini|mock)["']/.test(text) && !f.endsWith(".test.ts") && !allowed.some((a) => f.startsWith(a)));
    expect(bad.map((b) => b.f)).toEqual([]);
  });
  it("AI modules are server-only", () => {
    for (const f of ["lib/ai/aiService.ts", "lib/ai/providers/gemini.ts", "lib/config.ts"]) {
      expect(readFileSync(f, "utf8")).toContain('import "server-only"');
    }
  });
});
