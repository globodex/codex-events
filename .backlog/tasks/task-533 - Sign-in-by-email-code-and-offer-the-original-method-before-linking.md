---
id: TASK-533
title: Sign in by email code and offer the original method before linking
status: In Progress
assignee:
  - '@codex'
created_date: '2026-12-12T13:59:04Z'
updated_date: '2026-12-12T14:08:06Z'
labels:
  - auth0
  - registration
dependencies: []
priority: high
type: feature
ordinal: 256000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Participants with an existing account need to return to the event without remembering a password or linking a second sign-in method.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [ ] #1 Universal Login uses email codes on the existing database connection for signup and login and keeps passwords and configured social sign-ins.
- [x] #2 A verified participant can use the original method without linking or choose to confirm both identities. Neither path loses the event destination.
- [ ] #3 Verify on test before releasing to production.
<!-- AC:END -->

## Definition of Done
<!-- DOD:BEGIN -->
- [x] #1 Canonical docs were updated or confirmed unchanged
- [x] #2 Code behavior matches canonical docs
- [x] #3 Relevant validation commands pass
- [x] #4 Tests were added or updated when behavior changed
- [ ] #5 Test gaps are documented when automation is not practical
- [x] #6 Config and developer workflow docs were updated when setup changed
- [x] #7 Auth and permissions changes follow the documented platform model
- [ ] #8 Risks and follow ups are recorded in the task summary
<!-- DOD:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Reuse Universal Login and the existing database connection. Preserve password settings and default to an email code. The registration page uses its existing form and AppButton controls. The registration email composable reads a verified match before consent. The server independently selects the connection and verifies the participant's choice. Linking requires fresh proof and a provider receipt. Local checks passed for lint, typecheck, 736 unit tests, 830 integration tests, the updated 76-test auth subset and 162 browser scenarios. The synthetic provider covers all six sign-in orders. Hosted verification follows the test deployment.
<!-- SECTION:NOTES:END -->
