import { ProfileSwitcher } from "./app-hero";
import { ButtonLink, H1 } from "./ui";

type P = { id: string; display_name: string; relation_to_owner: string };

// Shared top of Today and Results: who this is, and the main action.
export function ProfileHero({ profiles, profile, line, canAdd = true }: { profiles: P[]; profile: P; line: string; canAdd?: boolean }) {
  return (
    <>
      <ProfileSwitcher profiles={profiles} activeId={profile.id} />
      <div className="mt-5 flex items-end justify-between gap-3">
        <div className="min-w-0">
          <H1>{profile.display_name}</H1>
          <p className="mt-1 text-sm text-white/85 md:text-base">{line}</p>
        </div>
        {canAdd && <ButtonLink href={`/p/${profile.id}/add`} icon="plus" className="shrink-0">Add report</ButtonLink>}
      </div>
    </>
  );
}
