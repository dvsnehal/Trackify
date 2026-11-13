import { after, NextResponse } from "next/server";
import { z } from "zod";
import { joinPages, readPdf, EXTRACTOR_VERSION } from "@/lib/pdf/extract";
import { extractIntoDrafts } from "@/lib/reports/process";
import { underRateLimit } from "@/lib/security/rateLimit";
import { errorCode, log } from "@/lib/security/log";
import { getContext } from "@/lib/supabase/context";

export const maxDuration = 120; // Vercel Hobby allows 300 s; extraction is bounded by AI_TIMEOUT_MS x retries

// Step 3 of the upload flow: the file is already in the private bucket (put there by the browser
// under storage RLS). Nothing about it is trusted until this handler has validated it.
export async function POST(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const id = z.uuid().safeParse((await params).id);
  if (!id.success) return NextResponse.json({ error: "not_found" }, { status: 404 });
  const ctx = await getContext();
  if (!ctx.hasConsent) return NextResponse.json({ error: "consent_needed" }, { status: 403 });
  const { supabase } = ctx;

  // Claim the row. One conditional update makes the handler safe to call twice.
  const { data: report } = await supabase.from("reports").update({ status: "extracting" })
    .eq("id", id.data).in("status", ["uploaded", "failed"]).select("id, org_id, profile_id, file_path").maybeSingle();
  if (!report) return NextResponse.json({ error: "not_found" }, { status: 404 });

  const discard = async () => {
    await supabase.storage.from("reports").remove([report.file_path]);
    await supabase.from("reports").delete().eq("id", report.id);
  };

  const file = await supabase.storage.from("reports").download(report.file_path);
  if (file.error) {
    await supabase.from("reports").delete().eq("id", report.id);
    return NextResponse.json({ error: "upload_missing" }, { status: 422 });
  }
  const read = await readPdf(new Uint8Array(await file.data.arrayBuffer()));
  if (!read.ok) {
    await discard();
    return NextResponse.json({ error: read.problem }, { status: 422 });
  }
  const { pdf } = read;

  const { data: same } = await supabase.from("reports").select("id, status")
    .eq("profile_id", report.profile_id).eq("file_sha256", pdf.sha256).neq("id", report.id).maybeSingle();
  if (same) {
    await discard();
    return NextResponse.json({ error: "duplicate", reportId: same.id, confirmed: same.status === "confirmed" }, { status: 409 });
  }

  const scanned = pdf.scanned;
  const { error } = await supabase.from("reports")
    .update({ file_sha256: pdf.sha256, page_count: pdf.pageCount, status: scanned ? "unsupported" : "extracting" }).eq("id", report.id);
  if (error) {
    log("report_update_failed", { report_id: report.id, code: errorCode(error) });
    await discard();
    return NextResponse.json({ error: "generic" }, { status: 500 });
  }
  await supabase.from("report_texts").upsert({ report_id: report.id, raw_text: joinPages(pdf.pages), extractor_version: EXTRACTOR_VERSION });
  if (scanned) return NextResponse.json({ status: "unsupported" });

  if (!(await underRateLimit("ai", ctx.user.id))) {
    await supabase.from("reports").update({ status: "failed" }).eq("id", report.id);
    return NextResponse.json({ status: "failed", reason: "rate_limited" });
  }
  const profileName = ctx.profiles.find((p) => p.id === report.profile_id)?.display_name ?? "";
  after(() => extractIntoDrafts(supabase, report, pdf.pages, profileName));
  return NextResponse.json({ status: "extracting" }, { status: 202 });
}
