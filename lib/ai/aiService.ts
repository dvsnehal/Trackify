import "server-only";
import { readFileSync } from "node:fs";
import path from "node:path";
import type { z } from "zod";
import { aiProviderName, config } from "@/lib/config";
import { createGeminiProvider } from "./providers/gemini";
import { mockProvider } from "./providers/mock";
import { ProviderError, type AIProvider, type GenerateRequest } from "./providers/types";
import { extractOutputSchema, mapOutputSchema, summaryOutputSchema, type ExtractOutput } from "./schemas";

// THE ONLY module that talks to an AI provider (BUILD_PROMPT §4.2). Enforced by an ESLint rule
// and by lib/ai/isolation.test.ts. Provider, model and key come from env vars only.

export const PROMPT_VERSIONS = { extract: "extract.v1", map: "map.v1", summary: "summary.v1" } as const;

// What gets stored in extraction_runs. No health content except raw_output, which lives in an
// RLS-protected table and is never logged.
export type AiRun = {
  provider: string;
  model: string;
  prompt_version: string;
  status: "ok" | "invalid_output" | "error";
  latency_ms: number;
  input_tokens: number | null;
  output_tokens: number | null;
  error_code: string | null;
  raw_output: unknown;
};

export type AiResult<T> = { output: T | null; run: AiRun };

let provider: AIProvider | undefined;
function getProvider(): AIProvider {
  if (provider) return provider;
  const c = config();
  return (provider = aiProviderName(c) === "gemini" ? createGeminiProvider(c.AI_API_KEY, c.AI_MODEL) : mockProvider);
}

const promptCache = new Map<string, string>();
function loadPrompt(version: string): string {
  let text = promptCache.get(version);
  if (!text) {
    text = readFileSync(path.join(process.cwd(), "lib/ai/prompts", `${version}.md`), "utf8");
    promptCache.set(version, text);
  }
  return text;
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

// Every call: structured JSON -> zod -> one retry carrying the validation error -> give up
// gracefully (the caller falls back to manual entry or the template). 429s and timeouts back off.
async function run<S extends z.ZodType>(
  task: GenerateRequest["task"], schema: S, input: string, vars: Record<string, string> = {},
): Promise<AiResult<z.infer<S>>> {
  const c = config();
  const p = getProvider();
  const version = PROMPT_VERSIONS[task];
  const base: Omit<AiRun, "status" | "latency_ms" | "error_code" | "raw_output"> = {
    provider: p.name, model: p.name === "mock" ? "rules-v1" : c.AI_MODEL, prompt_version: version, input_tokens: null, output_tokens: null,
  };
  let prompt = loadPrompt(version);
  for (const [k, v] of Object.entries({ ...vars, input })) prompt = prompt.replace(`{{${k}}}`, () => v);

  const started = Date.now();
  let lastError = "error";
  let lastRaw: unknown = null;
  let invalid = false;
  for (let attempt = 0; attempt <= c.AI_MAX_RETRIES; attempt++) {
    try {
      const res = await p.generateJson({ task, prompt, input, schema, timeoutMs: c.AI_TIMEOUT_MS });
      base.input_tokens = res.inputTokens;
      base.output_tokens = res.outputTokens;
      lastRaw = res.json;
      const parsed = schema.safeParse(res.json);
      if (parsed.success) {
        return { output: parsed.data, run: { ...base, status: "ok", latency_ms: Date.now() - started, error_code: null, raw_output: res.json } };
      }
      invalid = true;
      lastError = "schema_mismatch";
      // retry once with the validation error included (paths and codes only, no values)
      const issues = parsed.error.issues.slice(0, 10).map((i) => `${i.path.join(".")}: ${i.code}`).join("; ");
      prompt += `\n\nYour previous answer did not match the required JSON shape (${issues}). Return corrected JSON only.`;
    } catch (e) {
      invalid = false;
      lastError = e instanceof ProviderError ? e.code : "unavailable";
      if (attempt < c.AI_MAX_RETRIES && ["rate_limited", "overloaded", "timeout"].includes(lastError)) await sleep(2000 * 2 ** attempt);
    }
  }
  return { output: null, run: { ...base, status: invalid ? "invalid_output" : "error", latency_ms: Date.now() - started, error_code: lastError, raw_output: invalid ? lastRaw : null } };
}

// `redactedText` must already have been through lib/security/redaction.
export function extractReport(redactedText: string): Promise<AiResult<ExtractOutput>> {
  return run("extract", extractOutputSchema, redactedText);
}

// Constrained to the dictionary: anything that is not one of `options` becomes "unknown".
export async function mapTestName(printedName: string, options: { slug: string; name: string }[]): Promise<AiResult<{ slug: string }>> {
  const result = await run("map", mapOutputSchema, printedName, { options: options.map((o) => `${o.slug}: ${o.name}`).join("\n") });
  if (result.output && !options.some((o) => o.slug === result.output!.slug)) result.output = { slug: "unknown" };
  return result;
}

// `factsText` is the deterministic template built from computed facts. The caller post-checks the
// answer against those facts and falls back to the template (lib/domain/summary.ts).
export function writeSummary(factsText: string): Promise<AiResult<{ text: string }>> {
  return run("summary", summaryOutputSchema, factsText);
}

export function usingRealProvider(): boolean {
  return getProvider().name !== "mock";
}
