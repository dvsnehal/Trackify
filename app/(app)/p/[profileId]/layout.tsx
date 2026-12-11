import { notFound } from "next/navigation";
import { ProfileHero } from "@/components/profile-hero";
import { EmptyState, Page } from "@/components/ui";
import { getContext, isSteward } from "@/lib/supabase/context";

// Panel M6: until the person allows it, other caregivers see only that they exist. RLS already
// returns no data; this explains why instead of showing an empty space.
export default async function ProfileLayout({ children, params }: { children: React.ReactNode; params: Promise<{ profileId: string }> }) {
  const { profileId } = await params;
  const ctx = await getContext();
  const profile = ctx.profiles.find((p) => p.id === profileId);
  if (!profile) notFound();
  if (profile.consent_state !== "pending" || isSteward(ctx, profile)) return children;
  return (
    <Page hero={<ProfileHero profiles={ctx.profiles} profile={profile} line="Waiting for their permission" canAdd={false} />}>
      <EmptyState title={`${profile.display_name} hasn't allowed caregivers yet`}>
        Their reports stay hidden from caregivers until {profile.display_name} agrees. The person who added them can send {profile.display_name} a link to agree, or confirm on their behalf if they can&rsquo;t use a phone or can&rsquo;t decide for themselves.
      </EmptyState>
    </Page>
  );
}
