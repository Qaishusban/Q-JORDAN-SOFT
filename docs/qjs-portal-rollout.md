# Customer portal rollout — review required

The branch provides a working interactive preview. Live customer registration,
quotation submission and the new administrator login are disabled until
VITE_QJS_PORTAL_ENABLED=true and the reviewed database cutover has been installed.
The legacy production site is unchanged.

## Why the cutover is required

The old website logs in by reading plaintext password records through the anonymous
API. The audited website policies also permit anonymous reads of quote requests and
anonymous modifications of some catalogue tables and image uploads. Merely hiding
the administrator button is not access control.

The project hosts multiple applications. Review the remaining applications and
their Auth/API policies before allowing new public accounts. Do not blindly alter
other systems. The staged SQL changes only the company website's named tables
and its two image buckets; it contains no credential values or customer data.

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
5. Configure verified email sign-up, allowed redirect URL /account and confirmation.
   Review CAPTCHA/abuse protection and email limits before public registration.
   Keep customer_enabled=false until the owner approves access and privacy wording.
6. Set VITE_QJS_PORTAL_ENABLED=true only on an approved deployment with the secure
   migration. Confirm guest quotation insertion, customer sign-in, new quotation
   ownership, administrator status updates, notification read receipts and logout.
7. Only then set customer_enabled=true on the settings row.

No old guest quotation is automatically attached to an account by matching its email.
A customer can only see requests submitted while authenticated; legacy and guest
requests remain available to authorised administrators.

Notifications are stored in the database and displayed in the signed-in portal.
They refresh on entry, focus, manual refresh, and every 45 seconds while open.
There is no new paid service, SMS, external push, or email notification delivery
in this phase. Email verification depends on the approved Supabase Auth setup.

The existing Smart School Bus Live routes /privacy-policy and /support remain in
place. /website-privacy is a draft for owner/legal review and must be approved
before customer registration is activated.
