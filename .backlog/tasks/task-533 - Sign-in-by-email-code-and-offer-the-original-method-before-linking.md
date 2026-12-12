---
id: TASK-533
title: Sign in by email code and offer the original method before linking
status: Done
assignee:
  - '@codex'
created_date: '2026-12-12T13:59:04Z'
updated_date: '2026-12-12T15:33:40Z'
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
Participants start with a one-time email code. Returning participants can use their original sign-in or verify both methods to link them. Both choices keep the event destination.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 A verified participant can use the original method without linking or choose to confirm both identities. Neither path loses the event destination.
- [x] #2 Verify on test before releasing to production.
- [x] #3 Use a separate Auth0 email connection by default. Keep passwords and configured social sign-ins. Verified matches can use the original method or link with both proofs.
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

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
The operator chose a separate Passwordless Email connection after the test tenant rejected database codes. Codex Events asks for the email once and sends it as the login hint to Universal Login. The registration page offers the original method or explicit linking after a verified match. Linking requires fresh proof and a provider receipt. An email match does not grant account access. The sign-in page follows the claim and account registration pages and reuses AppCard, AppFormField, AppInput and AppButton. Those pages require authentication, so the public form has its own route. Only the Codex Events application uses the email connection.
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Released v1.40.0 from 058f3119 after test deployment 48989269296. Production deployment 48991766064 passed. Lint, typecheck, unit, integration and BDD checks passed. Integration tests covered all 12 ordered sign-in pairs, including preservation of registration, roles, consent and the event destination.

Hosted test checks used controlled addresses. A new address reached registration with consent unchecked. An existing account used the original Google sign-in after the code and returned to both test credits. The password screen offered reset. Production checks confirmed delivery to a controlled inbox, the code prompt, the password entry flow, the Google and GitHub redirects and the event return path.

A first link requires proof of the original method. No live accounts were linked and no password was changed. A complete GitHub sign-in and live account linking were outside the hosted checks. The production deployment application already had both connection option permissions. Test retains both approved permissions.
<!-- SECTION:FINAL_SUMMARY:END -->
