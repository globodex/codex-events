---
id: TASK-542
title: Let everyone with protected gallery access find their own photos
status: In Progress
assignee:
  - '@codex'
created_date: '2026-12-16T21:18:27Z'
updated_date: '2026-12-16T21:29:46Z'
field_updated_at:
  content: '2026-12-16T21:29:46.884Z'
labels: []
dependencies: []
modified_files:
  - OPERATOR.md
  - app/components/account/events/AccountEventGalleryPanel.vue
  - docs/api-surface.md
  - docs/domain-model.md
  - docs/permissions-matrix.md
  - docs/tech-stack.md
  - docs/testing-strategy.md
  - tests/bdd/features/authenticated/participant-photos.feature
  - tests/bdd/steps/participant-photos.steps.ts
  - tests/bdd/support/platform-fixtures.ts
ordinal: 265000
workflow_history:
  - at: '2026-12-16T21:18:28Z'
    status: In Progress
  - at: '2026-12-16T21:29:46Z'
    checked: {ac: [1, 2], dod: [1, 2, 3, 4, 5, 6, 7]}
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Event staff, track and challenge mentors, judges and admins can appear in the photos too. Alex wants the same optional on-device search for the full event team and a production release.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 Approved participants, staff including mentors, judges, event admins and platform admins can search their own photos in a gallery they can access. Public photos pages and gallery permissions stay unchanged.
- [x] #2 Personal results skip hidden photos, use the device-local reference per account and event, and keep editing actions in the regular gallery.
- [ ] #3 The project checks pass and the production release is verified.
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

## Implementation Plan

<!-- SECTION:PLAN:BEGIN -->
1. Reuse the account gallery and its existing device-only search for all authorized viewers.
2. Test the roles, hidden photos, regular controls and private searches with isolated accounts.
3. Run project validation, push main and verify production.
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Search is available in the account gallery for all existing viewers. Matches skip hidden previews and leave upload and moderation in the regular lists. No change to gallery access, policy text or server data. Lint, typecheck, 738 unit tests, 853 integration tests and 172 browser scenarios passed. The staff scenario passed twice more. Eight isolated browser checks covered a judge without a registration, event and platform admins, staff, track, open track and challenge mentors, plus public and unauthorized access. The scoped codehygiene review had no findings in the changed lines.
<!-- SECTION:NOTES:END -->
