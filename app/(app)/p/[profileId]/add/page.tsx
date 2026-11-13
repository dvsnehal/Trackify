import { notFound } from "next/navigation";
import { ButtonLink, H1, Page } from "@/components/ui";
import { getContext } from "@/lib/supabase/context";
import { Uploader } from "./uploader";

export const metadata = { title: "Add report" };

export default async function AddReport({ params }: { params: Promise<{ profileId: string }> }) {
  const { profileId } = await params;
  const ctx = await getContext();
  const profile = ctx.profiles.find((p) => p.id === profileId);
  if (!profile) notFound();
  return (
    <Page width="max-w-[680px]" hero={<>
      <ButtonLink href={`/p/${profile.id}`} variant="onDark" icon="back" className="border-0 px-0">{profile.display_name}</ButtonLink>
      <div className="mt-4"><H1>Add a report</H1></div>
      <p className="mt-3 text-white/85">Choose the PDF your lab sent for {profile.display_name}. We read the values, then you check them before anything is saved.</p>
    </>}>
      <Uploader profileId={profile.id} />
    </Page>
  );
}
