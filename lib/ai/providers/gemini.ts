import "server-only";
import { ApiError, GoogleGenAI } from "@google/genai";
import { z } from "zod";
import { ProviderError, type AIProvider, type GenerateRequest, type GenerateResponse } from "./types";

export function createGeminiProvider(apiKey: string, model: string): AIProvider {
  const client = new GoogleGenAI({ apiKey });
  return {
    name: "gemini",
    async generateJson(req: GenerateRequest): Promise<GenerateResponse> {
      try {
        const res = await client.models.generateContent({
          model,
          contents: req.prompt,
          config: {
            temperature: 0,
            responseMimeType: "application/json",
            responseJsonSchema: z.toJSONSchema(req.schema),
            abortSignal: AbortSignal.timeout(req.timeoutMs),
          },
        });
        let json: unknown;
        try {
          json = JSON.parse(res.text ?? "");
        } catch {
          throw new ProviderError("bad_response");
        }
        return { json, inputTokens: res.usageMetadata?.promptTokenCount ?? null, outputTokens: res.usageMetadata?.candidatesTokenCount ?? null };
      } catch (e) {
        if (e instanceof ProviderError) throw e;
        if (e instanceof ApiError) throw new ProviderError(e.status === 429 ? "rate_limited" : "unavailable");
        const name = (e as { name?: string })?.name;
        throw new ProviderError(name === "TimeoutError" || name === "AbortError" ? "timeout" : "unavailable");
      }
    },
  };
}
