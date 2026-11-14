import { H1, H2, Page } from "@/components/ui";
import { CONSENT_POINTS } from "@/lib/strings";

export const metadata = { title: "Privacy notice" };

// Draft notice. Wording, grievance contact and retention periods are NEEDS LEGAL REVIEW (docs/PRIVACY.md).
export default function Privacy() {
  return (
    <Page width="max-w-[720px]" hero={<><p className="font-display text-lg font-bold">Report Tracker</p><div className="mt-6"><H1>Privacy notice</H1></div><p className="mt-3 text-white/85">Draft, version 14 Nov 2026. This is a family prototype, not a public service.</p></>}>
      <div className="space-y-8">
        {CONSENT_POINTS.map((p) => (
          <section key={p.title}><H2>{p.title}</H2><p className="mt-2">{p.body}</p></section>
        ))}
        <section><H2>Where it is kept</H2><p className="mt-2">Your reports and results are stored in a private database and file store. Files can only be opened by people you have given access to, through links that stop working after five minutes.</p></section>
        <section><H2>Who can see it</H2><p className="mt-2">You and the caregivers you invite. The text of each report is also sent to the AI service described above so its values can be read. We do not sell your data and we do not use it for advertising.</p></section>
        <section><H2>Children</H2><p className="mt-2">Reports for someone under 18 can only be added by their parent or legal guardian.</p></section>
        <section><H2>Your choices</H2><p className="mt-2">In Settings you can download everything, delete a report, a person or your whole account, and withdraw your consent. Deleting is permanent.</p></section>
        <section><H2>Questions or complaints</H2><p className="mt-2">Contact the person who invited you to this app. A formal grievance contact will be published before the app is opened to the public.</p></section>
      </div>
    </Page>
  );
}
