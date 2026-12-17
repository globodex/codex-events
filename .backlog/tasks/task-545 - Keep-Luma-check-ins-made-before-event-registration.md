---
id: TASK-545
title: Keep Luma check-ins made before event registration
status: In Progress
assignee:
  - '@codex'
created_date: '2026-12-17T22:40:17Z'
updated_date: '2026-12-17T23:02:17Z'
field_updated_at:
  status: '2026-12-17T22:40:31.369Z'
  assignee: '2026-12-17T22:40:31.369Z'
  content: '2026-12-17T23:02:17.688Z'
labels: []
dependencies: []
modified_files:
  - docs/api-surface.md
  - docs/domain-model.md
  - docs/lifecycle-and-state-machines.md
  - docs/schema-outline.md
  - docs/testing-strategy.md
  - drizzle/0104_luma_guest_check_in.sql
  - >-
    server/api/events/[eventId]/applications/actions/apply-staged-decisions.post.ts
  - server/api/events/[eventId]/applications/index.post.ts
  - server/api/public/events/[slug]/luma/webhooks.post.ts
  - server/database/schema.ts
  - server/domains/applications/luma-guest-list-sync.ts
  - server/domains/applications/luma-guest-list.ts
  - server/domains/applications/luma-webhooks.ts
  - tests/integration/server/api/luma-guest-list-routes.test.ts
priority: high
type: bug
ordinal: 268000
workflow_history:
  - at: '2026-12-17T22:40:18Z'
    status: To Do
  - at: '2026-12-17T22:40:31Z'
    from: To Do
    status: In Progress
  - at: '2026-12-17T23:02:17Z'
    checked: {ac: [1, 2, 3, 4]}
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
A participant can get scanned at the door before registering on Codex Events. The signed update loses the scan when there is no approved registration yet, and a guest list refresh ignores ticket scans. The participant stays at the check-in step and cannot claim credits.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 A signed Luma scan on the private guest list survives until the matching registration is approved, including when registration comes later.
- [x] #2 Guest list refresh and CSV upload keep the first check-in and recover missing attendance for approved registrations.
- [x] #3 Matching stays private and event-specific, respects existing check-ins and admin overrides, and records each new check-in once.
- [x] #4 Tests prove the participant can see and redeem credits after a scan before registration and after recovery.
- [ ] #5 Deploy the fix for Linz and verify the release and the event configuration without changing guest attendance.
<!-- AC:END -->

## Definition of Done
<!-- DOD:BEGIN -->
- [ ] #1 Canonical docs were updated or confirmed unchanged
- [ ] #2 Code behavior matches canonical docs
- [ ] #3 Relevant validation commands pass
- [ ] #4 Tests were added or updated when behavior changed
- [ ] #5 Test gaps are documented when automation is not practical
- [ ] #6 Config and developer workflow docs were updated when setup changed
- [ ] #7 Auth and permissions changes follow the documented platform model
- [ ] #8 Risks and follow ups are recorded in the task summary
<!-- DOD:END -->

## Implementation Plan

<!-- SECTION:PLAN:BEGIN -->
1. Reproduce the scan before registration and refresh paths using signed local fixtures and verify the credit gate.
2. Save the first valid check-in time with each private guest and use it at matching approval and guest reconciliation. Keep existing event, email, attendance and revision guards.
3. Test retries, event isolation, existing attendance, credit access and all import paths. Update the product contracts.
4. Run all validation and code review, push the isolated fix, publish a patch release and verify production for Linz without altering the roster.
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Local integration reproduction confirmed that registration after a scan and refresh after registration both left an approved participant with zero offers and a blocked claim. The same test with the scan after registration passed.

Verified early and late scans, credit redemption and missing webhook recovery with local test accounts. Reproduced a second account inheriting a scan on withdrawal. The migration now consumes each guest scan in the attendance write, and a duplicate delivery cannot transfer it after withdrawal.

A signed update, a Luma refresh or a CSV upload saves the first scan on the private guest entry. A matching approved registration picks it up once. The database guard prevents a second account using a consumed scan. Existing staff attendance and admin overrides keep their effect.

Lint, type checking, 738 unit tests, 863 integration tests and 176 isolated browser scenarios passed. Tests that timed out under concurrent load passed on separate reruns with their original limits. Code Hygiene found two long lines in the patch. Both were wrapped and the changed lines passed its second review.
<!-- SECTION:NOTES:END -->

## Questions & answers

<!-- SECTION:QUESTIONS:BEGIN -->
### Q1

Asked 2026-12-17T22:40:32Z by @codex

> Should early scans be saved on the private guest list, applied to approved registrations and released before Linz?

Answered 2026-12-17T22:40:32Z by @alex

> Fix, test and deploy to production for Linz
<!-- SECTION:QUESTIONS:END -->
