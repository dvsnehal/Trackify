import { createProfile } from "@/app/actions/account";
import { ProfileForm } from "@/components/profile-form";
import { ButtonLink, H1, Page } from "@/components/ui";
import { getContext } from "@/lib/supabase/context";

export const metadata = { title: "Add a person" };

export default async function NewProfile() {
  const { profiles } = await getContext();
  const first = profiles.length === 0;
  return (
    <Page hero={<>
      {!first && <ButtonLink href={`/p/${profiles[0].id}`} variant="onDark" icon="back" className="border-0 px-0">Back</ButtonLink>}
      <div className="mt-4"><H1>{first ? "Whose reports are these?" : "Add a person"}</H1></div>
      <p className="mt-3 max-w-[52ch] text-white/85">{first ? "Start with one person. You can add family members later and keep everyone's reports separate." : "Each person has their own reports, charts and notes."}</p>
    </>}>
      <ProfileForm action={createProfile} submit={first ? "Continue" : "Add person"} />
    </Page>
  );
}
