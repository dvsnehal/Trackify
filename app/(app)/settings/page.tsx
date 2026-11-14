import { cookies } from "next/headers";
import { setTextSize, withdrawConsent } from "@/app/actions/account";
import { deleteAccount, deleteProfile, removeMember, revokeInvite } from "@/app/actions/data";
import { signOut } from "@/app/actions/auth";
import { DeleteForm } from "@/components/delete-form";
import { Block, Button, ButtonLink, Disclaimer, H1, H2, Page } from "@/components/ui";
import { formatDate } from "@/lib/format";
import { getContext, roleIn } from "@/lib/supabase/context";
import { CONSENT_VERSION } from "@/lib/strings";
import { InviteForm } from "./invite-form";

export const metadata = { title: "Settings" };

export default async function Settings() {
  const ctx = await getContext();
  const large = (await cookies()).get("text")?.value === "large";
  const home = ctx.profiles[0] ? `/p/${ctx.profiles[0].id}` : "/profiles/new";
  const { data: invites } = ctx.ownOrgId
    ? await ctx.supabase.from("caregiver_invites").select("id, email, expires_at, accepted_at, accepted_by, revoked_at").eq("org_id", ctx.ownOrgId).order("created_at", { ascending: false })
    : { data: [] };
  const { data: members } = ctx.ownOrgId ? await ctx.supabase.from("organization_members").select("user_id, role").eq("org_id", ctx.ownOrgId) : { data: [] };
  const now = new Date().toISOString();
  const caregivers = (invites ?? []).filter((i) => i.accepted_by && (members ?? []).some((m) => m.user_id === i.accepted_by));
  const waiting = (invites ?? []).filter((i) => !i.accepted_at && !i.revoked_at && i.expires_at > now);

  return (
    <Page hero={<><ButtonLink href={home} variant="onDark" icon="back" className="border-0 px-0">Back to results</ButtonLink><div className="mt-4"><H1>Settings</H1></div><p className="mt-2 text-white/85">Signed in as {ctx.user.email}</p></>}>
      <div className="space-y-12">
        <section aria-labelledby="s-text">
          <H2 id="s-text">Text size</H2>
          <form action={setTextSize} className="mt-4 flex flex-wrap gap-3">
            <Button type="submit" name="size" value="default" variant={large ? "secondary" : "primary"} aria-pressed={!large} className="min-h-14">Default</Button>
            <Button type="submit" name="size" value="large" variant={large ? "primary" : "secondary"} aria-pressed={large} className="min-h-14 text-xl">Large</Button>
          </form>
        </section>

        <section aria-labelledby="s-people">
          <H2 id="s-people" count={ctx.profiles.length}>People</H2>
          <ul className="mt-4 grid gap-3 md:grid-cols-2">
            {ctx.profiles.map((p) => (
              <li key={p.id}><Block>
                <div className="flex items-center justify-between gap-3">
                  <div className="min-w-0"><p className="truncate text-lg font-bold">{p.display_name}</p><p className="text-sm text-muted">{p.relation_to_owner === "Self" ? "Me" : p.relation_to_owner}{p.org_id !== ctx.ownOrgId ? " · shared with you" : ""}</p></div>
                  {roleIn(ctx, p.org_id) !== "viewer" && <ButtonLink href={`/p/${p.id}/edit`} variant="secondary" icon="edit">Edit</ButtonLink>}
                </div>
                {roleIn(ctx, p.org_id) === "owner" && (
                  <div className="mt-4"><DeleteForm action={deleteProfile} id={p.id} summary="Delete this person" word={p.display_name} button={`Delete ${p.display_name} forever`}
                    warning={`This permanently deletes ${p.display_name}, all of their reports and PDFs, every saved value, and their timeline. This can't be undone.`} /></div>
                )}
              </Block></li>
            ))}
          </ul>
          <ButtonLink href="/profiles/new" variant="secondary" icon="plus" className="mt-4">Add a person</ButtonLink>
        </section>

        <section aria-labelledby="s-care">
          <H2 id="s-care">Caregivers</H2>
          <p className="mt-2 max-w-[60ch] text-muted">A caregiver can see everyone listed above, add, check and delete reports, edit people&rsquo;s details and add notes. They can&rsquo;t delete a person, invite others, or delete your account.</p>
          {caregivers.length > 0 && (
            <ul className="mt-4 grid gap-3 md:grid-cols-2">
              {caregivers.map((c) => (
                <li key={c.id}><Block className="flex items-center justify-between gap-3">
                  <div className="min-w-0"><p className="truncate font-bold">{c.email}</p><p className="text-sm text-muted">Joined {formatDate(c.accepted_at)}</p></div>
                  <form action={removeMember}><input type="hidden" name="user_id" value={c.accepted_by!} /><Button type="submit" variant="danger">Remove</Button></form>
                </Block></li>
              ))}
            </ul>
          )}
          {waiting.length > 0 && (
            <ul className="mt-4 grid gap-3 md:grid-cols-2">
              {waiting.map((i) => (
                <li key={i.id}><Block className="flex items-center justify-between gap-3">
                  <div className="min-w-0"><p className="truncate font-bold">{i.email}</p><p className="text-sm text-muted">Invited · link works until {formatDate(i.expires_at)}</p></div>
                  <form action={revokeInvite}><input type="hidden" name="id" value={i.id} /><Button type="submit" variant="secondary">Cancel</Button></form>
                </Block></li>
              ))}
            </ul>
          )}
          <InviteForm />
        </section>

        <section aria-labelledby="s-data">
          <H2 id="s-data">Your data</H2>
          <div className="mt-4 space-y-4">
            <Block>
              <p className="font-bold">Download everything</p>
              <p className="mt-1 text-muted">A ZIP file with your people, reports, confirmed results and notes as spreadsheets (CSV) and JSON, plus the original PDFs.</p>
              <a href="/api/export" download className="mt-4 inline-flex min-h-12 items-center gap-2 rounded-full border-2 border-petrol px-5 font-bold text-petrol hover:bg-white">Export my data</a>
            </Block>
            <Block>
              <p className="font-bold">How your data is used</p>
              <p className="mt-1 text-muted">You agreed to version {CONSENT_VERSION}. <a className="font-bold underline" href="/privacy">Read the privacy notice</a>. If you withdraw, we stop reading new reports straight away and you can then download or delete what is saved.</p>
              <form action={withdrawConsent} className="mt-4"><Button type="submit" variant="secondary">Withdraw my consent</Button></form>
            </Block>
          </div>
        </section>

        <section aria-labelledby="s-account">
          <H2 id="s-account">Account</H2>
          <form action={signOut} className="mt-4"><Button type="submit" variant="secondary">Sign out</Button></form>
          <div className="mt-6 max-w-2xl"><DeleteForm action={deleteAccount} summary="Delete my account" word="DELETE MY ACCOUNT" button="Delete my account forever"
            warning="This permanently deletes your sign-in, every person you added, all their reports, PDFs, results and notes. Caregivers you invited lose access. This can't be undone. Copies in routine database backups, where the hosting plan keeps any, expire on their own schedule." /></div>
        </section>

        <section aria-labelledby="s-about">
          <H2 id="s-about">About</H2>
          <Disclaimer className="mt-3 max-w-[70ch] text-base" />
          <p className="mt-3 max-w-[70ch] text-muted">Questions or complaints: contact the person who invited you. A formal grievance contact will be published before this app is opened to the public.</p>
        </section>
      </div>
    </Page>
  );
}
