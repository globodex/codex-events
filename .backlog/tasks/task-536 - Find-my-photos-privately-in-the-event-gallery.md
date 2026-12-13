---
id: TASK-536
title: Find my photos privately in the event gallery
status: Done
assignee:
  - '@codex'
created_date: '2026-12-13T11:57:24Z'
updated_date: '2026-12-13T12:22:23Z'
field_updated_at:
  status: '2026-12-13T12:22:23.466Z'
  assignee: '2026-12-13T11:57:41.835Z'
  content: '2026-12-13T12:22:22.862Z'
labels: []
dependencies: []
references:
  - app/components/account/events/AccountEventGalleryPanel.vue
  - app/components/events/EventGalleryPanel.vue
documentation:
  - docs/domain-model.md
modified_files:
  - OPERATOR.md
  - app/components/account/events/AccountEventGalleryPanel.vue
  - app/components/events/EventGalleryPanel.vue
  - app/components/shell/AppShellFooter.vue
  - bun.lock
  - docs/api-surface.md
  - docs/domain-model.md
  - docs/permissions-matrix.md
  - docs/tech-stack.md
  - docs/testing-strategy.md
  - nuxt.config.ts
  - package.json
  - public/third-party-notices.generated.json
  - server/middleware/00.security-headers.ts
  - tests/bdd/features/authenticated/participant-photos.feature
  - tests/bdd/steps/participant-photos.steps.ts
  - tests/bdd/support/platform-fixtures.ts
  - app/components/account/events/molecules/GallerySelfie.vue
  - app/composables/useGalleryFaceSearch.ts
  - app/domains/events/gallery-face.worker.ts
type: feature
ordinal: 259000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Participants want to find pictures of themselves in large event galleries. The reference selfie and matches must stay on the participant’s device, with no email or notification workflow.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 An approved participant can opt in from the private Gallery and take a selfie to search the current event.
- [x] #2 Matching runs locally on authorized photos including group shots, participant photos and pages beyond the first. The ordinary gallery and viewer still work.
- [x] #3 Photos of me shows possible matches only to the caller. They can stop a scan and clear local data. Leaving the gallery or changing account or event cannot leak results.
- [x] #4 The feature sends no selfie, face data or match results to any server and adds no emails, notifications, or background jobs.
- [x] #5 Real browser checks cover matching, camera errors, empty results, access boundaries and local cleanup.
- [x] #6 Allow live camera or local photo selection. Remember the face locally for this account and event until cleared, keeping matches in memory only.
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
1. Extend the private account gallery with a participant-only search control and a local Photos of me filter. Reuse its filters, mosaic and viewer. Keep regular gallery reads unchanged.
2. Allow the same-origin camera after an explicit request and a local file alternative. Load the face model locally on demand. Keep only the reference on this device per account and event. Clear it on request.
3. Scan the protected list in pages using previews. Cancel work and clear results on context changes. Keep requests independent of matches. Add no server-side matching or notifications.
4. Verify actual matching and privacy with isolated browser fixtures, update the canonical docs, run project checks and review changed lines.
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Component map. AccountEventGalleryPanel owns the participant filter and search lifecycle through useGalleryFaceSearch. EventGalleryPanel provides slots for the extra filter and the content of an empty mosaic. GallerySelfie takes a local camera or file preview and emits only a confirmed image or cancel. The closest existing control is the gallery upload picker. It adds images to the event, so the private selfie needs an independent input and explicit save action. The existing viewer and photo cards show matches. The isolated browser worker loads same-site models and compares one preview at a time.

An approved participant searches the gallery on request, even without check-in. A search of 131 fixture photos used two list reads and 131 preview reads. Both a group photo beyond the first page and a participant photo matched. The browser reused local previews for the results. The scenario rejected uploads, cross-origin requests and extra API requests. It also checked the viewer, account and event isolation, staff exclusion, stopping a scan, invalid selfies, camera denial and release, no matches, unavailable previews and clearing after reload.

The built worker matched the expected group, rejected another photo and detected an invalid group reference in both Chromium and WebKit. Local browser checks found one 128-number reference in IndexedDB and zero entries after forgetting it. They also covered blocked storage, cancellation while loading the model, switching tabs, leaving the page, partial preview failure and 320px dark mode. Camera tests used a simulated video stream. Physical cameras and recognition accuracy across a representative event population remain untested.

Lint, type checking, 737 unit tests, 845 integration tests, 168 isolated browser scenarios, the Cloudflare build and git diff checks passed. The codehygiene review prompted a simpler validation path for invalid selfies. Third-party notices were generated from a clean frozen install. No migration, binding or external face service is needed.
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Added Find me in photos to the private participant gallery. A participant can take or select a selfie and save a face pattern in this browser for their account and event. They can search again for new photos or clear their pattern. Selfies and results stay local. The feature adds no notification workflow. Checks passed in the isolated suites and the built matcher ran in Chromium and WebKit.

Matches can be wrong or incomplete. Searches download previews and use device resources. Site data removal also clears saved references. Operators should review privacy requirements for all people in gallery photos before rollout.
<!-- SECTION:FINAL_SUMMARY:END -->

## Questions & answers

<!-- SECTION:QUESTIONS:BEGIN -->
### Q1

Asked 2026-12-13T12:00:09Z by @codex

> How should participants provide their own selfie?

Answered 2026-12-13T12:00:11Z by @alex

> Change the camera policy and allow taking a selfie or choosing a picture on the device.

### Q2

Asked 2026-12-13T12:00:13Z by @codex

> How long should this device remember the reference?

Answered 2026-12-13T12:00:15Z by @alex

> Remember my face on this device for this event until I clear it.
<!-- SECTION:QUESTIONS:END -->
