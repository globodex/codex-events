---
id: TASK-539
title: Show the full platform policies beside each other during account registration
status: Done
assignee:
  - '@codex'
created_date: '2026-12-13T22:34:19Z'
updated_date: '2026-12-13T22:55:52Z'
field_updated_at:
  content: '2026-12-13T22:55:52.602Z'
  status: '2026-12-13T22:55:52.601Z'
labels: []
dependencies: []
modified_files:
  - app/components/account/organisms/AccountPolicyReview.vue
  - app/components/shell/AppShellHeader.vue
  - app/pages/account/register.vue
  - tests/bdd/steps/registration-email.steps.ts
  - tests/bdd/steps/account-management.steps.ts
  - docs/domain-model.md
  - docs/testing-strategy.md
ordinal: 262000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
People should be able to read both current documents in place and find the two separate checkboxes together. Alex selected the two-reader layout for first-time and returning users and requested production deployment.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 Both current documents and their versions are visible inline side by side on desktop and stacked on narrow screens, using the platform header and themes.
- [x] #2 The two unchecked choices stay together next to Continue. Missing a box focuses it without losing the other choice. Exact-version submission, account setup, linking, and event registration keep their existing behavior.
- [x] #3 The app passes the project checks and the tagged production release serves the new form.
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
1. Apply the approved layout to the account policy step only and document it.
2. Exercise both screen sizes and missed confirmations with isolated fixtures, then run all project checks and code hygiene.
3. Push the scoped change and verify the production release.
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
RegistrationConfirmations combines a progress count, event question rows and a Read dialog for an optional document. PublicLegalDocument owns a standalone page with its own navigation and loading states. Neither fits the paired readers and plain choices without branching the shared event UI. AccountPolicyReview composes the existing AppMarkdownRenderer and AppCheckbox controls, with the page owning the action, document versions and submission. No changes to authentication, acceptance storage, event registration or policy content.

Verified with the published Privacy Policy v5 and Platform Terms v4 in an isolated browser fixture at 320, 360, 400, 875 and 1280 pixels. A returning fixture user saw new document versions, sent no acceptance after one check, submitted the two exact versions and returned to account settings. The narrow shared header needs less space for its signed-in account button to keep the brand visible.

The shared header reserves less width below 400 px. All five viewport checks passed again, including full wordmark and button visibility at 320 × 568. Lint, typecheck, 737 unit tests, 845 integration tests and 168 browser scenarios passed across runs. The unit suite used two workers on rerun. Resource pressure caused 12 timeouts and 3 out-of-memory errors in integration. Rerunning the four affected files with a longer timeout passed all 131 tests. The Prizes page browser timeout passed on a one-worker rerun. The scoped code hygiene scan found no issues on changed script lines.
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Version 1.41.2 shows both published documents in place, with their two independent choices beside Continue. Narrow phones have room for the brand and controls. The release workflow succeeded at https://github.com/globodex/codex-events/actions/runs/49175200724 for a52c978f. Verified the deployed account route bundle contains the inline readers, missing-choice messages and both submission paths. Anonymous access still redirects to sign-in. The live Privacy Policy v5 and Platform Terms v4 match the pre-release content exactly. End-to-end acceptance was tested with isolated accounts only. No configuration or data migration was needed.
<!-- SECTION:FINAL_SUMMARY:END -->
