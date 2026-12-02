---
id: TASK-530
title: Download participant totals for event reporting
status: Done
assignee:
  - '@jesus'
created_date: '2026-12-02T10:28:00Z'
updated_date: '2026-12-02T10:59:00Z'
labels: []
dependencies: []
ordinal: 253000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Event organizers need to report registration form and attendance totals without sharing participant-level data.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 Event and platform admins can download CSV totals from Participants; other roles cannot.
- [x] #2 Totals cover the full eligible event roster regardless of the visible filters and exclude personal data and free-text answers.
- [x] #3 Categorical registration answers and attendance use explicit denominators.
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
1. Add an admin-only CSV download and reuse roster eligibility and check-in logic.
2. Count current registration categories for approved and checked-in participants; omit free-text values.
3. Verify authorization, CSV contents and the Participants download in fixtures.
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Lint, typecheck, 732 unit tests, 820 integration tests and both focused Participants browser scenarios passed. The browser downloaded totals for all 105 fixture participants while the list showed only 100. API tests verified event-only scope, staff and participant denial, deleted/staff exclusions, check-in overrides, option deduplication, and no free-text or identity values. The code hygiene pass simplified the answer-reading expression. Production verification remains.
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Event and platform admins can download totals-only CSVs from Participants. The report uses the entire eligible Codex Events roster, counts approved and effectively checked-in answers separately, and exports no identities or free-text values. Local checks, targeted BDD, staging run 46862368026 and production run 46864580371 passed. Verified v1.38.0 by downloading the completed Vienna event report and checking its 51 aggregate rows; an anonymous request returned 401 with private, no-store. No permissions were changed.
<!-- SECTION:FINAL_SUMMARY:END -->
