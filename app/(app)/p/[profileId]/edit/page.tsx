import { notFound } from "next/navigation";
import { updateProfile } from "@/app/actions/account";
import { attestPatientConsent, pausePatientConsent } from "@/app/actions/consent";
import { ConsentLinkForm } from "@/components/consent-link-form";
import { ActionForm, SubmitButton } from "@/components/forms";
import { ProfileForm } from "@/components/profile-form";
import { Button, ButtonLink, H1, H2, Page } from "@/components/ui";
import { getContext, isSteward } from "@/lib/supabase/context";

export const metadata = { title: "Edit person" };

export default async function EditProfile({ params }: { params: Promise<{ profileId: string }> }) {
  const { profileId } = await params;
  const ctx = await getContext();
  const profile = ctx.profiles.find((p) => p.id === profileId);
  if (!profile) notFound();
  return (
    <Page hero={<><ButtonLink href="/settings" variant="onDark" icon="back" className="border-0 px-0">Settings</ButtonLink><div className="mt-4"><H1>Edit {profile.display_name}</H1></div></>}>
      <ProfileForm action={updateProfile} values={profile} submit="Save changes" />
      {isSteward(ctx, profile) && profile.relation_to_owner.toLowerCase() !== "self" && (
        <section id="sharing" aria-labelledby="sharing-h" className="mt-10 max-w-[68ch] border-t border-line pt-6">
          <H2 id="sharing-h">Sharing with caregivers</H2>
          {profile.consent_state === "pending" ? (
            <>
              <p className="mt-2">Caregivers you invited can&rsquo;t see {profile.display_name}&rsquo;s reports until {profile.display_name} agrees. You can keep adding and checking reports meanwhile.</p>
              <ConsentLinkForm profileId={profile.id} name={profile.display_name} />
              <ActionForm action={attestPatientConsent} className="mt-6 rounded-block bg-surface p-4">
                <input type="hidden" name="profile_id" value={profile.id} />
                <p className="font-bold">If {profile.display_name} can&rsquo;t use a phone or can&rsquo;t decide for themselves</p>
                <label className="mt-3 flex min-h-11 items-start gap-3">
                  <input type="checkbox" name="attest" value="yes" required className="mt-1 size-5 shrink-0" />
                  <span>I confirm that {profile.display_name} agreed, or that I am entitled to decide for them. This is recorded with my name and the date.</span>
                </label>
                <SubmitButton variant="secondary" pendingText="Saving…" className="mt-3">Confirm on their behalf</SubmitButton>
              </ActionForm>
            </>
          ) : (
            <>
              <p className="mt-2">{profile.consent_state === "patient" ? `${profile.display_name} agreed` : "You confirmed on their behalf"} that caregivers you invited can see these reports.</p>
              <form action={pausePatientConsent} className="mt-3">
                <input type="hidden" name="profile_id" value={profile.id} />
                <Button type="submit" variant="secondary">Stop sharing with caregivers</Button>
              </form>
            </>
          )}
        </section>
      )}
    </Page>
  );
}
