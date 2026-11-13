import { NextResponse, type NextRequest } from "next/server";
import { quickCheck } from "@/lib/pdf/extract";
import { underRateLimit } from "@/lib/security/rateLimit";
import { getContext } from "@/lib/supabase/context";

// Web Share Target (§8.1): Android "Share -> Report Tracker" POSTs the PDF here once the app is
// installed. The file has to pass through our server, so Vercel's 4.5 MB body limit applies.
const MAX_SHARED_BYTES = 4 * 1024 * 1024;
const DAY = 24 * 60 * 60 * 1000;

// A relative Location keeps the browser on the host it is already using (request.url can report a
// different host name behind a proxy or in development, which would drop the session cookie).
function back(_request: NextRequest, path: string) {
  return new NextResponse(null, { status: 303, headers: { Location: path } }); // 303: follow with GET
}

export async function POST(request: NextRequest) {
  const ctx = await getContext(); // proxy.ts has already sent signed-out visitors to /sign-in
  if (!ctx.hasConsent) return back(request, "/consent");
  if (!ctx.ownOrgId) return back(request, "/");
  let file: FormDataEntryValue | null = null;
  try {
    file = (await request.formData()).get("file");
  } catch {
    return back(request, "/share/error?reason=too_large");
  }
  if (!(file instanceof File)) return back(request, "/share/error?reason=not_pdf");
  if (file.size > MAX_SHARED_BYTES) return back(request, "/share/error?reason=too_large_share");
  const bytes = new Uint8Array(await file.arrayBuffer());
  const problem = quickCheck(bytes);
  if (problem) return back(request, `/share/error?reason=${problem}`);
  if (!(await underRateLimit("upload", ctx.user.id))) return back(request, "/share/error?reason=rate_limited");

  // Hold the file in the user's own inbox folder until they say whose report it is.
  const inbox = ctx.supabase.storage.from("reports");
  const { data: old } = await inbox.list(`${ctx.ownOrgId}/_inbox`);
  const stale = (old ?? []).filter((o) => o.created_at && Date.now() - Date.parse(o.created_at) > DAY).map((o) => `${ctx.ownOrgId}/_inbox/${o.name}`);
  if (stale.length) await inbox.remove(stale);

  const id = crypto.randomUUID();
  const { error } = await inbox.upload(`${ctx.ownOrgId}/_inbox/${id}.pdf`, bytes, { contentType: "application/pdf", upsert: false });
  if (error) return back(request, "/share/error?reason=generic");
  return back(request, `/share/${id}`);
}
