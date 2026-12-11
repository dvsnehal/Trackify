import "server-only";
import { GoogleGenAI } from "@google/genai";
import { z } from "zod";
import { ProviderError, type AIProvider, type GenerateRequest, type GenerateResponse } from "./types";

// Gemini rejects schemas with these bounds as "too many states" (400). zod in aiService still enforces them.
// shortcut: also drops a *property* named like one of these keys; none exist today, walk schema nodes if one is added.
const UNSERVABLE = new Set(["maxItems", "pattern", "minimum", "maximum"]);
function servableSchema(schema: z.ZodType): unknown {
  return JSON.parse(JSON.stringify(z.toJSONSchema(schema), (k, v) => (UNSERVABLE.has(k) ? undefined : v)));
}

// Uses the Interactions API: generateContent returns 404 for keys created after Dec 2026 (DECISIONS.md).
export function createGeminiProvider(apiKey: string, model: string): AIProvider {
  const client = new GoogleGenAI({ apiKey });
  return {
    name: "gemini",
    async generateJson(req: GenerateRequest): Promise<GenerateResponse> {
      try {
        const res = await client.interactions.create(
          {
            model,
            input: req.prompt,
            store: false, // report text must not be kept on Google's side (default is true)
            generation_config: { temperature: 0 },
            response_format: { type: "text", mime_type: "application/json", schema: servableSchema(req.schema) },
          },
          // aiService.run owns retries and backoff; the SDK must not multiply calls
          { retries: { strategy: "none" }, fetch_options: { signal: AbortSignal.timeout(req.timeoutMs) } },
        );
        let json: unknown;
        try {
          json = JSON.parse(res.output_text ?? "");
        } catch {
          throw new ProviderError("bad_response");
        }
        return { json, inputTokens: res.usage?.total_input_tokens ?? null, outputTokens: res.usage?.total_output_tokens ?? null };
      } catch (e) {
        if (e instanceof ProviderError) throw e;
        const { name, status } = (e ?? {}) as { name?: string; status?: number };
        if (status === 429) throw new ProviderError("rate_limited");
        if (status === 503) throw new ProviderError("overloaded"); // "high demand", transient: aiService backs off
        throw new ProviderError(name === "TimeoutError" || name === "AbortError" ? "timeout" : "unavailable");
      }
    },
  };
}
