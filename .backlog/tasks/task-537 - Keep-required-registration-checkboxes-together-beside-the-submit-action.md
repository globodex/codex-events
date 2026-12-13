---
id: TASK-537
title: Keep required registration checkboxes together beside the submit action
status: Done
assignee:
  - '@codex'
created_date: '2026-12-13T16:45:03Z'
updated_date: '2026-12-13T17:00:04Z'
field_updated_at:
  status: '2026-12-13T17:00:04.945Z'
  assignee: '2026-12-13T16:45:41.245Z'
  content: '2026-12-13T17:00:04.945Z'
labels: []
dependencies: []
modified_files:
  - app/components/AppCheckbox.vue
  - app/components/account/molecules/RegistrationConfirmations.vue
  - app/components/account/events/AccountEventGalleryPanel.vue
  - app/components/account/events/AccountEventPublishedRosterPanel.vue
  - app/components/account/events/molecules/AccountEventDetailsDialog.vue
  - app/components/account/events/molecules/GallerySelfie.vue
  - >-
    app/components/applications/participant-registration/ParticipantRegistrationCommitmentsSection.vue
  - >-
    app/components/applications/participant-registration/ParticipantRegistrationForm.vue
  - >-
    app/components/applications/participant-registration/ParticipantRegistrationProgressRail.vue
  - app/domains/accounts/registration.ts
  - app/domains/applications/participant-registration-definition.ts
  - app/pages/account/register.vue
  - docs/domain-model.md
  - docs/testing-strategy.md
  - tests/bdd/features/authenticated/registration-questions.feature
  - tests/bdd/steps/account-management.steps.ts
  - tests/bdd/steps/registration-email.steps.ts
  - tests/bdd/steps/registration-questions.steps.ts
  - tests/bdd/support/platform-fixtures.ts
  - >-
    tests/unit/app/domains/applications/participant-registration-definition.test.ts
ordinal: 260000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
People arriving from event links miss the first checkbox after scrolling past a long policy. Apply the approved preview to account registration, renewed confirmation and event applications.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 Both platform confirmations stay adjacent to Continue. Read opens the exact current text without changing either choice.
- [x] #2 Only the applicable event confirmations appear together by the submit action, including talk applications, with existing progress and validation.
- [x] #3 Missing confirmations receive focus and a clear error while already checked items stay checked on phone and desktop.
- [x] #4 Verify the two forms in the isolated browser suite and document the behavior.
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
1. Apply the approved form layout using the existing checkbox, document renderer, registration state and event validation.
2. Group visible confirmations beside the final action. Check keyboard navigation, dialogs and mobile recovery.
3. Run all validation suites, review changes and release on main.
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
The pages own the documents and input state. A shared registration group renders the count and rows and emits checkbox changes. AppCheckbox supplies the native checkbox. AccountEventDetailsDialog is the closest dialog. Its trigger is fixed to a card corner. Extend its trigger for a separate Read button and keep the existing document renderer. ParticipantRegistrationCommitmentsSection owns event choices and the existing controller focuses the first error.

The final form uses a native checkbox group with a count and accessible errors. Reading never changes an answer. Changed document IDs clear their own check. Certificate and gallery notices describe public visibility, original downloads and local face storage. Dependencies, permissions, document versioning and bootstrap are unchanged.
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Account confirmation, event registration and Meetup proposals keep all required confirmations above the final button. The first missing confirmation receives focus without resetting checked answers. Verified the final policy in the isolated registration fixture at phone and desktop sizes, including keyboard return, scroll and Close. Lint, typecheck, 737 unit tests, 845 integration tests and 168 isolated browser scenarios passed. Code hygiene reported no issues on changed script lines. Publishing the updated platform documents prompts existing users to review them.
<!-- SECTION:FINAL_SUMMARY:END -->
