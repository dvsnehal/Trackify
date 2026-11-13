import { z } from "zod";
import { ButtonLink, H1, Notice, Page } from "@/components/ui";
import { getContext } from "@/lib/supabase/context";
import { ERRORS } from "@/lib/strings";
import { SharedReport } from "@/app/(app)/p/[profileId]/add/uploader";

export const metadata = { title: "Add shared report" };

const REASONS: Record<string, string> = {
  not_pdf: ERRORS.not_pdf, too_large: ERRORS.too_large, rate_limited: ERRORS.rate_limited, generic: ERRORS.generic,
  too_large_share: "That PDF is too large to share straight into the app (over 4 MB). Open the app and use Add report instead, which accepts up to 10 MB.",
};

export default async function Shared({ params, searchParams }: { params: Promise<{ inboxId: string }>; searchParams: Promise<{ reason?: string }> }) {
  const { inboxId } = await params;
  const { reason } = await searchParams;
  const ctx = await getContext();
  const home = ctx.profiles[0] ? `/p/${ctx.profiles[0].id}` : "/profiles/new";
  const valid = z.uuid().safeParse(inboxId).success;
  return (
    <Page width="max-w-[680px]" hero={<><p className="font-display text-lg font-bold">Report Tracker</p><div className="mt-6"><H1>{valid ? "Who is this report for?" : "We couldn't add that file"}</H1></div></>}>
      {!valid ? (
        <div className="space-y-5"><Notice tone="error">{REASONS[reason ?? ""] ?? ERRORS.generic}</Notice><ButtonLink href={home}>Go to my results</ButtonLink></div>
      ) : ctx.profiles.length === 0 ? (
        <div className="space-y-5"><Notice tone="attention">Add a person first, then share the PDF again.</Notice><ButtonLink href="/profiles/new">Add a person</ButtonLink></div>
      ) : (
        <SharedReport inboxId={inboxId} profiles={ctx.profiles.map((p) => ({ id: p.id, name: p.display_name }))} />
      )}
    </Page>
  );
}
