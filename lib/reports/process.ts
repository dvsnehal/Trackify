import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { extractReport, mapTestName, usingRealProvider, type AiRun } from "@/lib/ai/aiService";
import { normalizeAlias } from "@/lib/normalize/alias";
import { dropRepeatedLines } from "@/lib/pdf/extract";
import { cleanLabName, redact } from "@/lib/security/redaction";
import { errorCode, log } from "@/lib/security/log";
import { createAdminClient } from "@/lib/supabase/admin";
import type { Database, Json } from "@/lib/supabase/database.types";
import { todayIST } from "@/lib/format";
import { loadDictionary } from "./dictionary";
import { buildDraftRows, unknownNames } from "./pipeline";

type Db = SupabaseClient<Database>;

const MAX_AI_MAPPINGS_PER_REPORT = 12;
const CACHEABLE_NAME = /^[A-Za-z0-9 .,()%/+&:'\-]{2,80}$/; // free-tier budget: unknown names beyond this stay unmapped

async function recordRun(supabase: Db, reportId: string, run: AiRun) {
  await supabase.from("extraction_runs").insert({ ...run, raw_output: (run.raw_output ?? null) as Json, report_id: reportId });
  log("ai_run", { report_id: reportId, provider: run.provider, model: run.model, prompt_version: run.prompt_version, status: run.status, code: run.error_code, latency_ms: run.latency_ms, input_tokens: run.input_tokens, output_tokens: run.output_tokens });
}

const plausibleDate = (d: string | null) => (d && d >= "1990-01-01" && d <= todayIST() ? d : null);

// Steps 4-6 of the upload flow (§4.3): redact -> AI extract -> deterministic post-processing ->
// draft rows. Runs after the response has been sent; the UI polls reports.status.
// `supabase` is the uploading user's own client, so every write here is checked by RLS.
export async function extractIntoDrafts(supabase: Db, report: { id: string; profile_id: string }, pages: string[], profileName: string): Promise<void> {
  try {
    const redacted = dropRepeatedLines(pages.map((p) => redact(p, [profileName]))).join("\f");
    const extraction = await extractReport(redacted);
    await recordRun(supabase, report.id, extraction.run);
    if (!extraction.output) {
      await supabase.from("reports").update({ status: "failed" }).eq("id", report.id).eq("status", "extracting");
      return;
    }
    const dict = await loadDictionary(supabase);

    // AI name mapping: only for names the dictionary cannot resolve and has never been asked about.
    const aiMapped = new Map<string, string | null>(dict.aiSuggestions);
    if (usingRealProvider()) {
      const toAsk = unknownNames(extraction.output.results, dict)
        .filter((n) => !dict.askedAndUnknown.has(normalizeAlias(n)) && !dict.aiSuggestions.has(normalizeAlias(n)))
        .slice(0, MAX_AI_MAPPINGS_PER_REPORT);
      const options = dict.definitions.map((d) => ({ slug: d.slug, name: d.canonical_name }));
      const admin = toAsk.length ? createAdminClient() : null; // service role: the shared alias cache only
      for (const name of toAsk) {
        const mapped = await mapTestName(name, options);
        await recordRun(supabase, report.id, mapped.run);
        if (!mapped.output) continue; // provider error: do not cache, ask again another day
        const testId = dict.definitions.find((d) => d.slug === mapped.output!.slug)?.id ?? null;
        aiMapped.set(normalizeAlias(name), testId);
        // The cache is shared across tenants. A name carrying anything beyond plain test-name
        // characters (which normalisation would silently strip) is used for this report only.
        if (!CACHEABLE_NAME.test(name)) continue;
        await admin!.from("test_aliases").upsert({ alias_normalized: normalizeAlias(name), test_id: testId, source: "ai", verified: false }, { onConflict: "alias_normalized", ignoreDuplicates: true });
      }
    }

    const rows = buildDraftRows(extraction.output.results, pages, dict, aiMapped);
    // The person may have stopped waiting and typed the values in (or even confirmed) meanwhile.
    // Only a report still marked "extracting" may receive these rows.
    const { data: still } = await supabase.from("reports").select("status").eq("id", report.id).maybeSingle();
    if (still?.status !== "extracting") return;
    if (rows.length) {
      const { error } = await supabase.from("test_results").insert(rows.map((r) => ({ ...r, report_id: report.id, profile_id: report.profile_id, status: "draft" })));
      if (error) throw error;
    }
    const collected = plausibleDate(extraction.output.collected_date);
    const reported = plausibleDate(extraction.output.report_date);
    await supabase.from("reports").update({
      status: "needs_review", lab_name: cleanLabName(extraction.output.lab_name), report_date: collected ?? reported, collected_at: collected,
    }).eq("id", report.id).eq("status", "extracting");
  } catch (e) {
    log("extraction_failed", { report_id: report.id, code: errorCode(e) });
    await supabase.from("reports").update({ status: "failed" }).eq("id", report.id).eq("status", "extracting");
  }
}
