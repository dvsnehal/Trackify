import { notFound } from "next/navigation";
import { updateProfile } from "@/app/actions/account";
import { ProfileForm } from "@/components/profile-form";
import { ButtonLink, H1, Page } from "@/components/ui";
import { getContext } from "@/lib/supabase/context";

export const metadata = { title: "Edit person" };

export default async function EditProfile({ params }: { params: Promise<{ profileId: string }> }) {
  const { profileId } = await params;
  const ctx = await getContext();
  const profile = ctx.profiles.find((p) => p.id === profileId);
  if (!profile) notFound();
  return (
    <Page hero={<><ButtonLink href="/settings" variant="onDark" icon="back" className="border-0 px-0">Settings</ButtonLink><div className="mt-4"><H1>Edit {profile.display_name}</H1></div></>}>
      <ProfileForm action={updateProfile} values={profile} submit="Save changes" />
    </Page>
  );
}
