---
id: TASK-533
title: Sign in by email code and offer the original method before linking
status: In Progress
assignee:
  - '@codex'
created_date: '2026-12-12T13:59:04Z'
updated_date: '2026-12-12T14:58:54Z'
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
- [x] #1 A verified participant can use the original method without linking or choose to confirm both identities. Neither path loses the event destination.
- [ ] #2 Verify on test before releasing to production.
- [ ] #3 Use a separate Auth0 email connection by default. Keep passwords and configured social sign-ins. Verified matches can use the original method or link with both proofs.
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
The operator chose a separate Passwordless Email connection after the test tenant rejected database codes. Codex Events asks for the email once and sends it as the login hint to Universal Login. The registration page offers the original method or explicit linking after a verified match. Linking requires fresh proof and a provider receipt. An email match does not grant account access. The sign-in page follows the claim and account registration pages and reuses AppCard, AppFormField, AppInput and AppButton. Those pages require authentication, so the public form has its own route. Only the Codex Events application uses the email connection.
<!-- SECTION:NOTES:END -->
