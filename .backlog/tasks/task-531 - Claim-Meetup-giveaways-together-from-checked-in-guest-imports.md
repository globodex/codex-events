---
id: TASK-531
title: Claim Meetup giveaways together from checked-in guest imports
status: Done
assignee: []
created_date: '2026-12-11T21:25:21Z'
updated_date: '2026-12-11T21:57:22Z'
labels: []
dependencies: []
priority: high
type: feature
ordinal: 254000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Organizers without Luma credentials need to work in batches. A checked-in participant should reach all assigned links without looking for a receipt.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 Preview checked-in approved guests and add only those guests. An explicit email action invites each new address once.
- [x] #2 Match the verified account email or a personal invitation. A participant can still enter a different Luma email.
- [x] #3 All assigned values appear on a repeatable success page for multi-offer claims. One-offer claims still open their link.
- [x] #4 Validate locally, deploy to test and verify through a dummy claim and receipt.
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
Update the eligibility and claim contracts and their docs. Extend the existing Credits panel, invitation queue and participant view. Test duplicate imports, concurrent claims, readback, email and delivery.
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
The Credits setup panel uses the existing attendee import controls and adds confirmation before writing. SimplifiedClaimReceipt uses the App buttons and Markdown renderer from AccountEventCreditsPanel. That panel loads ordinary offers itself, while the receipt must show only values assigned in the private claim response. SimplifiedGiveawayEmailPreview is an organizer dialog with sample values.

Lint, typecheck, 733 unit tests, the full integration suite and 161 isolated browser scenarios passed. The focused set of 18 claim route tests also covers expired delivery leases across batches. The code hygiene pass simplified the pending invitation query and the receipt comparison. Test deployment and mailbox verification use synthetic credit links.

Test workflow 48881473030 succeeded. The deployed preview filtered a simulated full export, reimport left the invite count unchanged, and a late import added one recipient. Verified automatic matching, the manual switch and a personal invitation with a different sign-in email. Both receipts arrived. Both demo links opened in separate tabs and matched the second receipt after reload. The first guest could not be claimed by a second account. No real coupons or guest data were used in the test.
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Organizers preview the full Luma CSV. Import and email invites only new, approved guests who checked in. The success page and receipt show all assigned values, with automatic redirect for a single offer. Verified locally and on test.codex-events.com. Registration must be open to invite. Manual email entry checks the guest list without verifying ownership of the mailbox. Separate inbox checks confirmed both demo links without redeeming any real credits.
<!-- SECTION:FINAL_SUMMARY:END -->
