"use server";

import { after } from "next/server";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { isGrounded } from "@/lib/domain/grounding";
import { isCritical } from "@/lib/domain/critical";
import { MAX_BYTES, splitPages } from "@/lib/pdf/extract";
import { loadDictionary } from "@/lib/reports/dictionary";
import { normaliseValue, resolveTestInput, type Attention } from "@/lib/reports/pipeline";
import { phraseSummaryWithAi, refreshSummaries } from "@/lib/reports/summary";
import { audit } from "@/lib/security/audit";
import { errorCode, log } from "@/lib/security/log";
import { underRateLimit } from "@/lib/security/rateLimit";
import { createAdminClient } from "@/lib/supabase/admin";
import { getContext } from "@/lib/supabase/context";
import { normalizeAlias } from "@/lib/normalize/alias";
import { todayIST } from "@/lib/format";
import { ERRORS } from "@/lib/strings";
import type { FormState } from "@/components/forms";

export type StartUpload = { ok: true; reportId: string; path: string } | { ok: false; error: string };

// Step 1 of the upload flow: checks, then a `reports` row and the storage path the browser may use.
export async function startUpload(profileId: string, size: number, source: "upload" | "share_target" = "upload"): Promise<StartUpload> {
  const ctx = await getContext();
  if (!ctx.hasConsent) return { ok: false, error: ERRORS.consent_needed };
  const profile = ctx.profiles.find((p) => p.id === profileId);
  if (!profile) return { ok: false, error: ERRORS.generic };
  if (!Number.isFinite(size) || size <= 0) return { ok: false, error: ERRORS.not_pdf };
  if (size > MAX_BYTES) return { ok: false, error: ERRORS.too_large };
  if (!(await underRateLimit("upload", ctx.user.id))) return { ok: false, error: ERRORS.rate_limited };
  const id = crypto.randomUUID();
  const path = `${profile.org_id}/${profile.id}/${id}.pdf`;
  // file_sha256 is filled in by the process route once the bytes have been read server-side
  const { error } = await ctx.supabase.from("reports").insert({ id, org_id: profile.org_id, profile_id: profile.id, file_path: path, file_sha256: `pending:${id}`, source });
  if (error) {
    log("report_create_failed", { code: errorCode(error) });
    return { ok: false, error: "You don't have permission to add reports for this person." };
  }
  await audit(ctx.supabase, { org_id: profile.org_id, action: "report_uploaded", entity_type: "report", entity_id: id });
  return { ok: true, reportId: id, path };
}

// A PDF shared into the app sits in the user's inbox folder. Once they pick a person, move it to
// that person's folder and create the report row. From here it is an ordinary upload.
export async function claimShared(inboxId: string, profileId: string): Promise<StartUpload> {
  const ctx = await getContext();
  if (!z.uuid().safeParse(inboxId).success || !ctx.ownOrgId) return { ok: false, error: ERRORS.generic };
  const bucket = ctx.supabase.storage.from("reports");
  const inboxPath = `${ctx.ownOrgId}/_inbox/${inboxId}.pdf`;
  const file = await bucket.download(inboxPath);
  if (file.error) return { ok: false, error: "That shared file is no longer waiting. Please share it again." };
  const started = await startUpload(profileId, file.data.size, "share_target");
  if (!started.ok) return started;
  const put = await bucket.upload(started.path, file.data, { contentType: "application/pdf", upsert: false });
  if (put.error) {
    await abandonUpload(started.reportId);
    return { ok: false, error: ERRORS.generic };
  }
  await bucket.remove([inboxPath]);
  return started;
}

// The upload did not complete: remove the placeholder row so it does not linger.
export async function abandonUpload(reportId: string): Promise<void> {
  const ctx = await getContext();
  if (!z.uuid().safeParse(reportId).success) return;
  await ctx.supabase.from("reports").delete().eq("id", reportId).eq("status", "uploaded");
}

// Reading is taking too long or was interrupted: let the person type the values in instead.
export async function giveUpReading(reportId: string): Promise<void> {
  const ctx = await getContext();
  if (!z.uuid().safeParse(reportId).success) return;
  await ctx.supabase.from("reports").update({ status: "failed" }).eq("id", reportId).eq("status", "extracting");
  redirect(`/reports/${reportId}/confirm`);
}

const field = (max: number) => z.string().trim().max(max);
const metaSchema = z.object({ lab_name: field(200), report_date: z.iso.date() });

// One action for the whole Confirm screen. Every submit first saves what was typed, so nothing is
// lost, then does what the pressed button asked: confirm, add a row, delete a row, or discard.
export async function saveConfirmScreen(_prev: FormState, data: FormData): Promise<FormState> {
  const reportId = z.uuid().safeParse(data.get("report_id"));
  if (!reportId.success) return { error: ERRORS.generic };
  const ctx = await getContext();
  const { supabase } = ctx;
  const { data: report } = await supabase.from("reports").select("id, org_id, profile_id, status, file_path").eq("id", reportId.data).maybeSingle();
  if (!report || report.status === "confirmed") return { error: "This report can't be changed here. It may already be saved." };
  // No button (the Enter key in a field) only saves what was typed. Confirming always takes a press of Save.
  const intent = String(data.get("intent") ?? "save");

  if (intent === "discard") {
    await supabase.storage.from("reports").remove([report.file_path]);
    await supabase.from("reports").delete().eq("id", report.id);
    await audit(supabase, { org_id: report.org_id, action: "report_deleted", entity_type: "report", entity_id: report.id });
    redirect(`/p/${report.profile_id}`);
  }

  const [{ data: rows }, { data: text }, dict] = await Promise.all([
    supabase.from("test_results").select("*").eq("report_id", report.id),
    supabase.from("report_texts").select("raw_text").eq("report_id", report.id).maybeSingle(),
    loadDictionary(supabase),
  ]);
  const pages = text ? splitPages(text.raw_text) : [];

  // 1. Save edits to existing rows.
  for (const row of rows ?? []) {
    if (intent === `delete:${row.id}`) continue;
    const value = field(60).safeParse(data.get(`value:${row.id}`));
    const unit = field(40).safeParse(data.get(`unit:${row.id}`) ?? row.unit_raw ?? "");
    const range = field(300).safeParse(data.get(`range:${row.id}`) ?? row.ref_text ?? "");
    if (!value.success || !unit.success || !range.success) return { error: "One of the fields is too long. Please shorten it." };
    if (!value.data) return { error: `Please enter a value for ${row.original_name}, or delete that row.` };
    const pickedTest = data.get(`test:${row.id}`);
    const resolved = pickedTest === null ? row.test_id : resolveTestInput(String(pickedTest), dict.definitions, dict.aliases);
    if (resolved === undefined) return { error: `We don't know the test "${String(pickedTest).slice(0, 60)}". Pick one from the list, or clear the box to keep the name printed on the report.` };
    const testId = resolved;
    const checked = data.get(`checked:${row.id}`) === "on";
    const changed = value.data !== row.value_raw || unit.data !== (row.unit_raw ?? "") || range.data !== (row.ref_text ?? "") || testId !== row.test_id;
    if (!changed && !checked) continue;

    const test = testId ? dict.tests.get(testId) ?? null : null;
    const n = normaliseValue({ value: value.data, unit: unit.data || null, range: range.data || null }, test, test ? dict.conversions.get(test.id) ?? [] : []);
    const attention: Attention[] = [...(!test ? ["unmapped" as const] : []), ...(!n.unitKnown ? ["unit_unknown" as const] : [])];
    const { unitKnown: _u, ...values } = n;
    const { error } = await supabase.from("test_results").update({
      ...values, test_id: testId, value_raw: value.data, unit_raw: unit.data || null, ref_text: range.data || null, attention,
      grounding_ok: isGrounded(value.data, pages, null, row.original_name),
      edited_by_user: true, // the person has looked at this row: it no longer blocks saving
      original_ai_value: changed && value.data !== row.value_raw ? row.original_ai_value ?? row.value_raw : row.original_ai_value,
    }).eq("id", row.id);
    if (error) return { error: ERRORS.generic };
    if (changed) await audit(supabase, { org_id: report.org_id, action: "value_edited", entity_type: "test_result", entity_id: row.id });
  }

  // 2. Report details.
  const meta = metaSchema.safeParse({ lab_name: data.get("lab_name") ?? "", report_date: data.get("report_date") ?? "" });
  if (meta.success && meta.data.report_date <= todayIST()) {
    await supabase.from("reports").update({ lab_name: meta.data.lab_name || null, report_date: meta.data.report_date }).eq("id", report.id);
  }

  // 3. What the pressed button asked for.
  if (intent.startsWith("delete:")) {
    await supabase.from("test_results").delete().eq("id", intent.slice(7)).eq("report_id", report.id);
    revalidatePath(`/reports/${report.id}/confirm`);
    return null;
  }
  if (intent === "add") {
    const added = z.object({ name: field(200).min(1), value: field(60).min(1), unit: field(40), range: field(300) })
      .safeParse({ name: data.get("new_name") ?? "", value: data.get("new_value") ?? "", unit: data.get("new_unit") ?? "", range: data.get("new_range") ?? "" });
    if (!added.success) return { error: "To add a test, enter at least its name and its value." };
    const testId = dict.aliases.get(normalizeAlias(added.data.name)) ?? null;
    const test = testId ? dict.tests.get(testId) ?? null : null;
    const n = normaliseValue({ value: added.data.value, unit: added.data.unit || null, range: added.data.range || null }, test, test ? dict.conversions.get(test.id) ?? [] : []);
    const { unitKnown, ...values } = n;
    const { error } = await supabase.from("test_results").insert({
      ...values, report_id: report.id, profile_id: report.profile_id, test_id: testId, original_name: added.data.name,
      value_raw: added.data.value, unit_raw: added.data.unit || null, ref_text: added.data.range || null,
      sort_order: (rows?.length ?? 0) + 1000, grounding_ok: isGrounded(added.data.value, pages, null, added.data.name), edited_by_user: true,
      attention: [...(!test ? ["unmapped"] : []), ...(!unitKnown ? ["unit_unknown"] : [])],
    });
    if (error) return { error: ERRORS.generic };
    revalidatePath(`/reports/${report.id}/confirm`);
    return null;
  }

  if (intent !== "confirm") {
    revalidatePath(`/reports/${report.id}/confirm`);
    return null;
  }
  if (!meta.success) return { error: "Please enter the date printed on the report." };
  if (meta.data.report_date > todayIST()) return { error: "The report date is in the future. Please check it." };
  // Panel M5: a value past a clinician-reviewed critical limit cannot be saved unacknowledged.
  const { data: saved } = await supabase.from("test_results").select("test_id, value_canonical, unit_canonical").eq("report_id", report.id);
  const critical = (saved ?? []).some((r) => isCritical(r.test_id ? dict.tests.get(r.test_id)?.slug : null, r.value_canonical === null ? null : Number(r.value_canonical), r.unit_canonical));
  if (critical && data.get("critical_ack") !== "on") return { error: "Please tick \"I have seen this\" in the red box at the top before saving." };
  const { error } = await supabase.rpc("confirm_report", { p_report: report.id });
  if (error) {
    const known: Record<string, string> = {
      unresolved_rows: "Some highlighted results still need a look. For each one, correct it, tick \"I checked this against the report\", or delete it.",
      no_results: "There are no results to save yet. Add at least one test below, or delete this report.",
      report_date_missing: "Please enter the date printed on the report.",
    };
    const key = Object.keys(known).find((k) => error.message.includes(k));
    if (!key) log("confirm_failed", { report_id: report.id, code: errorCode(error) });
    return { error: key ? known[key] : ERRORS.generic };
  }

  // The person has confirmed these rows, so an AI-suggested name mapping they kept is now verified.
  const { data: confirmed } = await supabase.from("test_results").select("original_name, test_id").eq("report_id", report.id).not("test_id", "is", null);
  if (confirmed?.length) {
    const admin = createAdminClient(); // service role: the shared alias cache only
    for (const r of confirmed) {
      await admin.from("test_aliases").update({ verified: true }).eq("source", "ai").eq("verified", false)
        .eq("alias_normalized", normalizeAlias(r.original_name)).eq("test_id", r.test_id!);
    }
  }
  // Summary: the deterministic template now; optional AI wording afterwards, kept only if it passes the post-check.
  await refreshSummaries(supabase, report.profile_id);
  after(async () => {
    // no consent (e.g. withdrawn while this report was waiting) means no AI call at all
    if (ctx.hasConsent && (await underRateLimit("ai", ctx.user.id))) await phraseSummaryWithAi(supabase, report.id);
  });
  revalidatePath("/", "layout");
  redirect(`/p/${report.profile_id}?saved=${report.id}`);
}
