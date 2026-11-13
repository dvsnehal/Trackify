import { cookies } from "next/headers";
import { setTextSize } from "@/app/actions/account";
import { signOut } from "@/app/actions/auth";
import { Block, Button, ButtonLink, H1, H2, Page } from "@/components/ui";
import { getContext } from "@/lib/supabase/context";

export const metadata = { title: "Settings" };

export default async function Settings() {
  const ctx = await getContext();
  const large = (await cookies()).get("text")?.value === "large";
  const home = ctx.profiles[0] ? `/p/${ctx.profiles[0].id}` : "/profiles/new";
  return (
    <Page hero={<><ButtonLink href={home} variant="onDark" icon="back" className="border-0 px-0">Back to results</ButtonLink><div className="mt-4"><H1>Settings</H1></div><p className="mt-2 text-white/85">Signed in as {ctx.user.email}</p></>}>
      <div className="space-y-10">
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
              <li key={p.id}><Block className="flex items-center justify-between gap-3">
                <div className="min-w-0"><p className="truncate text-lg font-bold">{p.display_name}</p><p className="text-sm text-muted">{p.relation_to_owner === "Self" ? "Me" : p.relation_to_owner}</p></div>
                <ButtonLink href={`/p/${p.id}/edit`} variant="secondary" icon="edit">Edit</ButtonLink>
              </Block></li>
            ))}
          </ul>
          <ButtonLink href="/profiles/new" variant="secondary" icon="plus" className="mt-4">Add a person</ButtonLink>
        </section>
        <section aria-labelledby="s-account">
          <H2 id="s-account">Account</H2>
          <form action={signOut} className="mt-4"><Button type="submit" variant="secondary">Sign out</Button></form>
        </section>
      </div>
    </Page>
  );
}
