---
id: TASK-535
title: Recognize event staff and track mentors with certificates
status: Done
assignee:
  - '@codex'
created_date: '2026-12-13T10:51:34Z'
updated_date: '2026-12-13T11:14:35Z'
field_updated_at:
  status: '2026-12-13T11:14:35.265Z'
  assignee: '2026-12-13T10:51:41.827Z'
  content: '2026-12-13T11:14:34.583Z'
labels: []
dependencies: []
references:
  - shared/domains/events/certificates.ts
  - server/domains/events/certificates.ts
  - app/components/public/events/EventCertificateCard.vue
documentation:
  - docs/domain-model.md
modified_files:
  - app/components/account/events/AccountEventCertificatesPanel.vue
  - app/components/events/EventParticipationCard.vue
  - app/components/public/events/EventCertificateCard.vue
  - app/pages/account/events/[slug]/index.vue
  - app/pages/events/[slug]/[userId].vue
  - docs/api-surface.md
  - docs/domain-model.md
  - docs/permissions-matrix.md
  - docs/schema-outline.md
  - docs/testing-strategy.md
  - >-
    server/api/events/[eventId]/applications/actions/send-certificate-emails.post.ts
  - server/application/operations/eligibility-manifest.ts
  - server/application/operations/generated-catalog.ts
  - server/application/operations/generated-output-schemas.ts
  - server/database/schema.ts
  - server/domains/events/account-event-certificates-page.ts
  - server/domains/events/account-event-entry-page.ts
  - server/domains/events/certificate-image.ts
  - server/domains/events/certificate-pdf.ts
  - server/domains/events/certificates.ts
  - server/domains/outcomes/email-queue.ts
  - server/domains/outcomes/emails.ts
  - shared/domains/events/account-event-certificates-page.ts
  - shared/domains/events/account-event-entry-page.ts
  - shared/domains/events/certificate-design.ts
  - shared/domains/events/certificates.ts
  - stories/public-events/EventCertificateCard.stories.ts
  - stories/public-events/fixtures/build-day.ts
  - tests/integration/server/api/account-event-certificates-page.test.ts
  - tests/integration/server/api/application-certificate-email-routes.test.ts
  - tests/integration/server/api/public-certificate-routes.test.ts
  - tests/integration/server/mcp/__snapshots__/mcp-protocol.test.ts.snap
  - tests/unit/server/domains/outcomes/emails.test.ts
  - tests/unit/shared/domains/events/certificates.test.ts
  - drizzle/0101_staff_certificates.sql
  - >-
    server/api/events/[eventId]/staff/[userId]/actions/set-certificate-revocation.post.ts
  - >-
    server/api/events/[eventId]/staff/me/actions/set-certificate-visibility.post.ts
type: enhancement
ordinal: 258000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
The people running an event and mentoring its tracks need recognition for their work. A participation certificate describes attendance and does not identify their contribution.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 Event Staff and Track Mentor have distinct role labels on web cards, PNGs and PDFs, with the event's foil design.
- [x] #2 The certificate page, verification details and sharing text reflect the contribution and keep participant results separate.
- [x] #3 Staff and mentor examples can be reviewed alongside the participation designs.
- [x] #4 Completed events issue a staff certificate without registration or check-in to current staff. A track, published open track or published challenge identifies a mentor. No drafts or competition data are exposed.
- [x] #5 Staff can hide their own certificate. Admins can view, revoke, restore and queue eligible staff certificates with the existing thank-you action, without duplicate emails or participant attendance controls on staff.
<!-- AC:END -->

## Definition of Done
<!-- DOD:BEGIN -->
- [x] #1 Canonical docs were updated or confirmed unchanged
- [x] #2 Code behavior matches canonical docs
- [x] #3 Relevant validation commands pass
- [x] #4 Tests were added or updated when behavior changed
- [x] #5 Test gaps are documented when automation is not practical
- [x] #6 Config and developer workflow docs were updated when setup changed
- [x] #7 Auth and permissions changes follow the documented platform model
- [x] #8 Risks and follow ups are recorded in the task summary
<!-- DOD:END -->

## Implementation Plan

<!-- SECTION:PLAN:BEGIN -->
1. Use the same certificate data for the public page, the web card, PNG and PDF. Put the contribution and assigned name on each staff or mentor certificate. Keep participant placements and prizes separate.
2. Use the existing public page for links and sharing. EventCertificateCard receives the certificate and renders the design. Keep all access and staff assignment decisions on the server.
3. Exercise previews in all formats and cover eligibility, access and sharing with route tests. Run lint, type and test checks and review changed lines.

4. Use the existing staff designation and published assignments, store staff controls and delivery timestamps on the assignment, extend Overview and Certificates, and test the public reads, owner and admin actions and queued email delivery.
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
The staff assignment supplies the role, access controls and delivery history. The same link serves one certificate per event and person. A current staff assignment takes priority over an application. Only a published challenge or open track title can appear. A removed or draft challenge leaves the person on Event Staff. A checked-in participant who loses the staff designation can use the participant certificate again.

Extended EventCertificateCard, AccountEventCertificatesPanel and the existing Overview control in place. Staff can turn the public link off and on. Admins can find mentors by assignment, revoke or restore access and send thank-you emails to all ready recipients. The send action reserves each eligible record once. The queue checks the address, current designation and certificate availability at delivery. The admin and owner actions use the existing role checks and audit log.

Reviewed real renders at 320, 390 and 1380 pixels, including long names, plus rasterized PDFs. QR codes from a test mentor PNG and PDF decoded to the same verification page. The five-design sample gallery passed 60 view checks and ten file comparisons. Isolated browser sessions verified first access without attendance, hiding and restoring all formats, mentor sharing details, staff filtering and revocation. A second check covered an admin with both roles, tab changes and a hidden event. Queue tests used a fake delivery service. No real emails were sent.

The release must include migration 0101_staff_certificates.sql. No new configuration is needed. The public role follows the current assignment. Previously saved files stay with their recipients when a shared link is disabled.

Lint and type checking passed, along with all 737 unit tests, 845 integration tests and 166 browser scenarios. Reviewed the exact permissions catalog changes for owner visibility and admin revocation, then ran the full integration suite against the updated snapshot. Rechecked 28 browser scenarios after simplifying the Public link switch. Codehygiene covered the touched TypeScript and Vue scripts. Two long route test statements were split for clarity, and the 24 public certificate route tests passed again. The standard Zod chain for the preview assignment length stays together with its adjacent fields. The generated catalog and schemas were regenerated and verified by the project tests. git diff --check passed.
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Event Staff and Track Mentor certificates recognize service at a completed event, including for staff without a registration. Web cards, PNGs, PDFs and verification pages show the role and any published assignment name. Owners control the public link. Admins can restore or revoke access and send thank-you emails to ready staff and participants. All automated checks passed. Browser checks also covered dual roles, QR verification and public access changes. Release with migration 0101. Production email delivery was not exercised. A person with both roles has a single link, and changes to their current assignment can change the certificate that link shows.
<!-- SECTION:FINAL_SUMMARY:END -->

## Questions & answers

<!-- SECTION:QUESTIONS:BEGIN -->
### Q1

Asked 2026-12-13T10:57:13Z by @codex

> Which staff should be recognized as track mentors?

Answered 2026-12-13T10:57:13Z by @alex

> Staff assigned to a track, open track, or challenge. Show the assigned name on the certificate.

### Q2

Asked 2026-12-13T10:57:14Z by @codex

> When do staff qualify?

Answered 2026-12-13T10:57:15Z by @alex

> When the event is completed, based on the staff assignment. No check-in needed.

### Q3

Asked 2026-12-13T10:57:15Z by @codex

> Which access controls and delivery options should staff have?

Answered 2026-12-13T10:57:16Z by @alex

> Include staff in the existing certificate workflow, with personal visibility controls, admin revocation, and the admin-triggered thank-you emails.
<!-- SECTION:QUESTIONS:END -->
