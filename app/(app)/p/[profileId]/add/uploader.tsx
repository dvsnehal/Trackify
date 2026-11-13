"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { abandonUpload, giveUpReading, startUpload } from "@/app/actions/reports";
import { Icon } from "@/components/icon";
import { buttonClass, Notice } from "@/components/ui";
import { createClient } from "@/lib/supabase/client";
import { ERRORS } from "@/lib/strings";

type State =
  | { step: "idle" }
  | { step: "uploading" }
  | { step: "reading"; reportId: string; slow: boolean }
  | { step: "error"; message: string; link?: { href: string; label: string } };

const PROBLEMS: Record<string, string> = {
  not_pdf: ERRORS.not_pdf, too_large: ERRORS.too_large, too_many_pages: ERRORS.too_many_pages, encrypted: ERRORS.encrypted,
  unreadable: ERRORS.unreadable, consent_needed: ERRORS.consent_needed,
};

export function Uploader({ profileId, sharedFile = false }: { profileId: string; sharedFile?: boolean }) {
  const router = useRouter();
  const input = useRef<HTMLInputElement>(null);
  const [state, setState] = useState<State>({ step: "idle" });
  const [ios, setIos] = useState(false);
  useEffect(() => setIos(/iPad|iPhone|iPod/.test(navigator.userAgent)), []);

  async function upload(file: File) {
    // Friendly checks first; the server repeats all of them on the real bytes.
    if (file.type !== "application/pdf" && !file.name.toLowerCase().endsWith(".pdf")) return setState({ step: "error", message: ERRORS.not_pdf });
    if (file.size > 10 * 1024 * 1024) return setState({ step: "error", message: ERRORS.too_large });
    setState({ step: "uploading" });
    const started = await startUpload(profileId, file.size, sharedFile ? "share_target" : "upload");
    if (!started.ok) return setState({ step: "error", message: started.error });
    const supabase = createClient();
    const sent = await supabase.storage.from("reports").upload(started.path, file, { contentType: "application/pdf", upsert: false });
    if (sent.error) {
      await abandonUpload(started.reportId);
      return setState({ step: "error", message: "The upload didn't finish. Please check your connection and try again." });
    }
    setState({ step: "reading", reportId: started.reportId, slow: false });
    const res = await fetch(`/api/reports/${started.reportId}/process`, { method: "POST" });
    const body = (await res.json().catch(() => ({}))) as { status?: string; error?: string; reportId?: string; confirmed?: boolean };
    if (body.error === "duplicate" && body.reportId) {
      return setState({ step: "error", message: ERRORS.duplicate, link: { href: body.confirmed ? `/reports/${body.reportId}` : `/reports/${body.reportId}/confirm`, label: "Open that report" } });
    }
    if (body.error) return setState({ step: "error", message: PROBLEMS[body.error] ?? ERRORS.generic });
    if (body.status === "unsupported" || body.status === "failed") return router.push(`/reports/${started.reportId}/confirm`);

    // Extraction runs in the background; watch the report's status (read under RLS).
    const begun = Date.now();
    for (;;) {
      await new Promise((r) => setTimeout(r, 2000));
      const { data } = await supabase.from("reports").select("status").eq("id", started.reportId).maybeSingle();
      if (data && data.status !== "extracting") return router.push(`/reports/${started.reportId}/confirm`);
      if (Date.now() - begun > 45_000) setState({ step: "reading", reportId: started.reportId, slow: true });
      if (Date.now() - begun > 180_000) return giveUpReading(started.reportId);
    }
  }

  if (state.step === "uploading" || state.step === "reading") {
    return (
      <div className="rounded-block bg-surface p-6" role="status" aria-live="polite">
        <div className="flex items-center gap-4">
          <span aria-hidden="true" className="size-8 shrink-0 animate-spin rounded-full border-4 border-track border-t-petrol" />
          <div>
            <p className="font-display text-xl font-bold">{state.step === "uploading" ? "Sending your PDF…" : "Reading your report…"}</p>
            <p className="text-muted">{state.step === "uploading" ? "This depends on your connection." : "This usually takes 10 to 20 seconds. Please keep this page open."}</p>
          </div>
        </div>
        {state.step === "reading" && state.slow && (
          <div className="mt-5">
            <p>This is taking longer than usual. You can keep waiting, or type the values in yourself.</p>
            <button type="button" className={buttonClass("secondary", "mt-3")} onClick={() => giveUpReading(state.reportId)}>Type the values in myself</button>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {state.step === "error" && (
        <Notice tone="error">
          <p className="font-bold">{state.message}</p>
          {state.link && <Link href={state.link.href} className="mt-1 inline-block font-bold underline">{state.link.label}</Link>}
        </Notice>
      )}
      <input ref={input} type="file" accept="application/pdf,.pdf" hidden aria-hidden="true" tabIndex={-1}
        onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) void upload(f); }} />
      <button type="button" className={buttonClass("primary", "w-full sm:w-auto")} onClick={() => input.current?.click()}>
        <Icon name="file" />Choose a PDF
      </button>
      <ul className="space-y-2 text-muted">
        <li>PDF files only, up to 10 MB and 30 pages.</li>
        <li>Photos and scanned reports can&rsquo;t be read yet, but you can type their values in.</li>
        {ios && <li>On iPhone: in WhatsApp, tap the PDF, then Share, then <strong>Save to Files</strong>. Then come back and tap Choose a PDF.</li>}
      </ul>
    </div>
  );
}
