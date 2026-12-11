import type { z } from "zod";

export type GenerateRequest = {
  task: "extract" | "map" | "summary";
  prompt: string; // the versioned prompt with its input filled in
  input: string; // the raw input on its own (the mock provider reads this, not the prompt)
  schema: z.ZodType; // sent to the provider as a JSON schema for structured output
  timeoutMs: number;
};

export type GenerateResponse = { json: unknown; inputTokens: number | null; outputTokens: number | null };

// One method. A second provider (OpenAI-compatible, Anthropic, Vertex) is one more file like gemini.ts.
export interface AIProvider {
  readonly name: string;
  generateJson(request: GenerateRequest): Promise<GenerateResponse>;
}

export class ProviderError extends Error {
  constructor(public code: "rate_limited" | "overloaded" | "timeout" | "unavailable" | "bad_response") {
    super(code);
  }
}
