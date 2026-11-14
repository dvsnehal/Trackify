import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { usingRealProvider, writeSummary } from "@/lib/ai/aiService";
import { computeFacts } from "@/lib/domain/facts";
import { postCheckSummary, templateSummary } from "@/lib/domain/summary";
import { log } from "@/lib/security/log";
import { createAdminClient } from "@/lib/supabase/admin";
import { getSeries, toFactRows } from "@/lib/supabase/confirmed";
import type { Database, Json } from "@/lib/supabase/database.types";

type Db = SupabaseClient<Database>;

// Summaries are built from deterministic facts over CONFIRMED values only (§5.4, §8.6).
// Every confirmed report of the profile is refreshed, because adding or deleting one report
// changes what "since last time" means for the reports after it.
export async function refreshSummaries(supabase: Db, profileId: string): Promise<void> {
  const rows = toFactRows(await getSeries(supabase, profileId));
  const reportIds = [...new Set(rows.map((r) => r.report_id))];
  // Reads above ran as the user (RLS). Writes use the service role, because clients are not
  // allowed to write summary text at all: it is shown as "generated from your confirmed values".
  const admin = createAdminClient();
  for (const reportId of reportIds) {
    const facts = computeFacts(rows.filter((r) => r.report_id === reportId), rows.filter((r) => r.report_id !== reportId));
    await admin.from("report_summaries").upsert({ report_id: reportId, text: templateSummary(facts), facts: facts as unknown as NonNullable<Json>, generator: "template", model: null, prompt_version: null });
  }
}

// Optional nicer wording for one report. The AI only rephrases the template; its answer is thrown
// away unless it passes the post-check (no new numbers, no banned phrases, not too long).
export async function phraseSummaryWithAi(supabase: Db, reportId: string): Promise<void> {
  if (!usingRealProvider()) return;
  const { data: row } = await supabase.from("report_summaries").select("text, facts").eq("report_id", reportId).maybeSingle();
  if (!row) return;
  const facts = row.facts as unknown as Parameters<typeof postCheckSummary>[1];
  if (!facts.changes?.length) return; // nothing worth rephrasing
  const res = await writeSummary(row.text);
  const text = res.output?.text.trim();
  const check = text ? postCheckSummary(text, facts) : { ok: false as const, reason: "length" as const };
  log("summary_ai", { report_id: reportId, provider: res.run.provider, model: res.run.model, status: check.ok ? "accepted" : `rejected_${check.reason}`, latency_ms: res.run.latency_ms });
  if (check.ok && text) {
    await createAdminClient().from("report_summaries").update({ text, generator: "ai", model: res.run.model, prompt_version: res.run.prompt_version }).eq("report_id", reportId);
  }
}
