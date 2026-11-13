import { notFound } from "next/navigation";
import { ProfileSwitcher } from "@/components/app-hero";
import { ButtonLink, EmptyState, H1, Page } from "@/components/ui";
import { getContext } from "@/lib/supabase/context";

export default async function ProfileHome({ params }: { params: Promise<{ profileId: string }> }) {
  const { profileId } = await params;
  const ctx = await getContext();
  const profile = ctx.profiles.find((p) => p.id === profileId);
  if (!profile) notFound(); // RLS already hides other people's profiles; this covers bad links
  return (
    <Page hero={<>
      <ProfileSwitcher profiles={ctx.profiles} activeId={profile.id} />
      <div className="mt-8 md:flex md:items-end md:justify-between">
        <div><H1>{profile.display_name}</H1><p className="mt-2 text-white/85">No reports yet</p></div>
        <ButtonLink href={`/p/${profile.id}/add`} icon="plus" className="mt-6 w-full md:mt-0 md:w-auto">Add report</ButtonLink>
      </div>
    </>}>
      <EmptyState title="Add your first report">
        Choose the PDF your lab sent you, for example the one you received on WhatsApp. We read the values, you check them against the report, and only then are they saved.
      </EmptyState>
    </Page>
  );
}
