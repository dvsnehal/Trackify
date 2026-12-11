import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  // Only lib/ai may talk to an AI provider (BUILD_PROMPT §4.2).
  {
    ignores: ["lib/ai/**", "**/*.test.ts", "scripts/**"],
    rules: {
      "no-restricted-imports": ["error", {
        paths: [{ name: "@google/genai", message: "Only lib/ai/providers may import an AI SDK. Call lib/ai/aiService instead." }],
        patterns: [{ group: ["**/ai/providers/*", "@/lib/ai/providers/*"], message: "Call lib/ai/aiService instead of a provider." }],
      }],
    },
  },
  { rules: { "@typescript-eslint/no-unused-vars": ["error", { argsIgnorePattern: "^_", varsIgnorePattern: "^_" }] } },
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    ".next-e2e/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
    "lib/supabase/database.types.ts",
    "test-results/**",
    "playwright-report/**",
  ]),
]);

export default eslintConfig;
