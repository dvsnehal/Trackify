import { ButtonLink, H1, Page } from "@/components/ui";

export default function NotFound() {
  return (
    <Page width="max-w-[680px]" hero={<H1>We can&rsquo;t find that page</H1>}>
      <p className="text-lg">The link may be old, or it may belong to a different account.</p>
      <ButtonLink href="/" className="mt-6">Go to my results</ButtonLink>
    </Page>
  );
}
