# Incident runbook

For the person responsible for the running app. Fill in the blanks before going live. **NEEDS LEGAL REVIEW:** the notification duties and deadlines under the DPDP Act.

## Contacts

| Role | Name | How to reach |
|---|---|---|
| Owner / decision maker | | |
| Developer | | |
| Lawyer | | |
| Supabase support | | https://supabase.com/dashboard/support |
| Vercel support | | https://vercel.com/help |

## First 30 minutes of any suspected incident

1. **Write down** the time, what you saw, and who told you. Keep adding to this note.
2. **Do not delete anything.** Logs and database rows are evidence.
3. **Contain.** Pick what fits:
   - Stop new sign-ups: `update app_settings set open_signups = false;`
   - Stop all AI calls: remove `AI_API_KEY` in Vercel and redeploy. The app keeps working with manual entry.
   - Take the app offline: pause the Vercel deployment.
4. Tell the owner and the developer.

## Scenarios

### A key has leaked (service-role key, AI key)

1. Supabase dashboard → Settings → API → roll the service-role key (and the JWT secret if the anon key is also exposed). For the AI key, revoke it in Google AI Studio and create a new one.
2. Update the variables in Vercel and redeploy.
3. The service-role key bypasses all access rules. Assume everything could have been read. Check Supabase logs for requests that did not come from the app, and treat it as a data breach until shown otherwise.

### Someone saw data that is not theirs

1. Capture the account, the URL, and what was visible.
2. Check `audit_log` and the Supabase API logs for that user.
3. Run `npm run test:rls` against a copy of the database. A failing test points at the broken rule.
4. Fix, add a test that would have caught it, deploy.
5. Assess notification (below).

### An account was taken over

1. Supabase dashboard → Authentication → find the user → sign out all sessions.
2. Remove any caregiver memberships that should not exist: `select * from organization_members where org_id = '…';`
3. Check `audit_log` for that organisation for uploads, exports and deletions in the period.
4. Help the person sign in again with a fresh code.

### Health data appeared in logs or error tracking

1. Delete the affected log entries at the provider.
2. Find the code path. All logging should go through `lib/security/log.ts`, which drops any field not on its allow-list. A leak means something bypassed it.
3. Fix and add a test.

### The AI provider reports an incident, or changes its terms

1. Remove `AI_API_KEY` to stop sending data.
2. Read the notice. Decide whether users must be told and whether consent text must change (bump `CONSENT_VERSION` in `lib/strings.ts`; users are then asked again).

### Data loss

1. Supabase paid plans: restore from the daily backup or point-in-time recovery to a **new** project first, verify, then switch over.
2. The free plan has no backups. Uploaded PDFs in storage may still exist even if rows are gone; do not delete the bucket.

## Notifying people

**NEEDS LEGAL REVIEW.** As reported, from 14 May 2027 the DPDP Act requires telling the Data Protection Board and each affected person about a personal data breach, with what happened, the likely consequences, and what they can do. Confirm the deadline and the form with a lawyer now, not during an incident.

Draft to adapt:

> On [date] we found that [what happened]. This affected [what data] for [who]. We have [what was done]. We recommend you [action, if any]. You can contact [name, email] with questions.

## Afterwards

Within a week: write what happened, why, how it was found, what was fixed, and what will stop it happening again. Add the missing test.
