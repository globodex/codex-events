---
id: TASK-533
title: Sign in by email code and offer the original method before linking
status: In Progress
assignee:
  - '@codex'
created_date: '2026-12-12T13:59:04Z'
updated_date: '2026-12-12T14:41:29Z'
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
- [x] #5 Test gaps are documented when automation is not practical
- [x] #6 Config and developer workflow docs were updated when setup changed
- [x] #7 Auth and permissions changes follow the documented platform model
- [ ] #8 Risks and follow ups are recorded in the task summary
<!-- DOD:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Before consent, a participant with a verified address and exactly one existing account may choose the original sign-in or explicitly request linking. Both options retain the event destination. The server verifies both identities and the provider receipt for a link. The deployed test tenant rejected email OTP on its existing password connection with operation_not_supported in run 48983623193. Signup verification by code is a separate setting. An independent passwordless connection would create separate identities. Do not equate an email match with ownership of the original account. The hosted database-code flow could not be exercised. Six provider orders, original sign-in without linking, denied proof and preserved registration are covered by automated fixtures.
<!-- SECTION:NOTES:END -->
