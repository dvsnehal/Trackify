import { notFound } from "next/navigation";
import { SheetActions } from "@/app/(app)/p/[profileId]/doctor/actions";
import { SheetArticle, type SheetData } from "@/app/(app)/p/[profileId]/doctor/sheet";
import { H1, Notice, Page } from "@/components/ui";
import { createClient } from "@/lib/supabase/server";
import { APP_NAME } from "@/lib/strings";

export const metadata = { title: "Doctor visit sheet", robots: { index: false } };

// Opened by the doctor from a link the patient or caregiver sent. No account; 24 hours; read-only.
export default async function SharedSheet({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  if (!/^[0-9a-f]{48}$/.test(token)) notFound();
  const supabase = await createClient();
  const { data } = await supabase.rpc("doctor_link_sheet", { p_token: token });
  const sheet = data as unknown as SheetData | null;
  return (
    <Page hero={<><p className="font-display text-lg font-bold">{APP_NAME}</p><div className="mt-6"><H1>{sheet ? "Doctor visit sheet" : "This link has stopped working"}</H1></div></>}>
      {sheet ? (
        <div className="space-y-6">
          <p className="no-print max-w-[64ch] text-muted">Shared with you by the patient or their caregiver. A read-only copy, as it was when they shared it. The link stops working 24 hours after it was made.</p>
          <SheetActions title={`${sheet.name}: lab results`} shareText="" />
          <SheetArticle data={sheet} />
        </div>
      ) : (
        <Notice>Links to a doctor sheet work for 24 hours, or until the person who sent it stops them. Please ask for a new one.</Notice>
      )}
    </Page>
  );
}
