# Customer portal rollout — review required

The branch provides a working interactive preview. Live customer registration,
quotation submission and the new administrator login are disabled until
the reviewed database cutover has been installed. An explicit VITE_QJS_PORTAL_ENABLED=false disables it for local previews.
The legacy production site is unchanged.

## Access and activation
The website administrator route is `/admin` and is not present in public navigation.
Use the development branch with `npm run dev -- --host 0.0.0.0 --port 5173`, then
append `/admin` to the forwarded preview URL. No credentials are embedded in the site.
The preview is intentionally disabled until the authentication cutover is installed.

The project hosts several applications. Review existing Auth, data policies, and shared
account behavior before coordinated deployment. This is an authorization migration, not a
visual-only change. The staged changes preserve existing records.

## Before enabling

1. Confirm the owner-approved administrator in Supabase Auth using an invitation
   or secure account provisioning; rotate legacy credentials. Do not copy plaintext
   passwords or use a customer-editable metadata field as a role.
2. Back up the affected website tables and define the rollback plan. Inspect current
   grants, policies and triggers for drift; review shared-project application impact.
3. Test the staged SQL in a separate non-production database; register as two
   separate customers and verify ownership isolation, denied admin writes, and
   status notifications. Check bucket permissions and Supabase advisors.
4. Coordinate publishing the updated website with installing the reviewed migration.
   Old admin login will stop working after the migration and old sessions are invalid
   for the new website. Verify the authorised admin membership and access on /admin.
5. Configure verified email sign-up, allowed redirect URLs /account and /admin?recovery=1, and confirmation. Keep existing redirects belonging to other applications.
   Review CAPTCHA/abuse protection and email limits before public registration.
   Keep customer_enabled=false until the owner approves access and privacy wording.
6. The new website checks for the secure database release record before activation. Confirm guest quotation insertion, customer sign-in, new quotation
   ownership, administrator status updates, notification read receipts and logout.
7. Only then set customer_enabled=true on the settings row.

No old guest quotation is automatically attached to an account by matching its email.
A customer can only see requests submitted while authenticated; legacy and guest
requests remain available to authorised administrators.

Notifications are stored in the database and displayed in the signed-in portal.
They refresh on entry, focus, manual refresh, and every 45 seconds while open.
There is no new paid service, SMS, external push, or email notification delivery
in this phase. Email verification depends on the approved Supabase Auth setup.

The admin password recovery screen uses approved Auth email delivery; verify the company account can receive the message before go-live. Changing its password affects other services using the same Auth account. Signing out uses local session scope.

The existing Smart School Bus Live routes /privacy-policy and /support remain in
place. /website-privacy is a draft for owner/legal review and must be approved
before customer registration is activated.
