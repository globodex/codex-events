---
id: TASK-544
title: Save original gallery photos and certificate images on iPhone
status: Done
assignee:
  - '@codex'
created_date: '2026-12-17T07:16:51Z'
updated_date: '2026-12-17T09:11:49Z'
field_updated_at:
  status: '2026-12-17T07:31:37.418Z'
  content: '2026-12-17T09:11:49.288Z'
labels: []
dependencies: []
modified_files:
  - app/components/AppImageDownload.vue
  - app/components/events/molecules/EventGalleryPhotoCard.vue
  - app/pages/events/[slug]/[userId].vue
  - docs/domain-model.md
  - tests/bdd/features/authenticated/image-downloads.feature
  - tests/bdd/steps/image-downloads.steps.ts
ordinal: 267000
workflow_history:
  - at: '2026-12-17T07:16:52Z'
    status: In Progress
  - at: '2026-12-17T07:31:37Z'
    from: In Progress
    status: Done
    checked: {ac: [1, 2, 3], dod: [1, 2, 3, 4, 5, 6, 7, 8]}
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
People using an iPhone want to save an original event photo or certificate PNG to Photos from the existing download action.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 The iPhone photo and certificate image actions share only the requested full image file. Photo downloads use the original upload.
- [x] #2 People can press and hold the full image when the share menu cannot save it. A cancellation never starts a download.
- [x] #3 Certificate PDFs and other devices retain direct downloads. Browser tests cover the supported paths.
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
1. Reuse the existing download addresses with a shared AppButton wrapper. Keep all access and file checks on the existing routes.
2. Handle the iPhone share menu and a press-and-hold option with the same original file. Release temporary data on close or navigation.
3. Exercise the gallery, certificate image, PDF and standard browser behavior in isolated browser tests, then run project checks and review.
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
EventGalleryPhotoCard and the public certificate page keep their links, labels and icons. AppImageDownload wraps AppButton and takes the download URL, file name stem and label slot. It handles iPhone taps and uses the dialog pattern from AccountEventDetailsDialog for a full image that can be pressed and held. AppButton alone cannot show this image and the account dialog owns an unrelated agenda trigger.

Safari on an isolated iPhone 16 simulator running iOS 26.2 saved a 1200 × 630 certificate PNG byte for byte. Both Save Image and touch-and-hold Save to Photos preserved all pixels in a 4579 × 4579 JPEG. Photos changed the JPEG file bytes. A separate WebKit run checked all five certificate types and their PDFs. Browser checks also covered a denied request, missing file sharing, an expired tap, Android and desktop.

Released [v1.48.0](https://github.com/globodex/codex-events/releases/tag/v1.48.0) from 5ab93256. The [production deployment](https://github.com/globodex/codex-events/actions/runs/50017175812) passed. The live public and account galleries load the same iPhone action as certificates. In iPhone emulation the live Track Mentor preview handed the exact 1200 × 630 PNG to the test share handler. Cancelling opened the press-and-hold view without a download. The PDF link remained direct. An anonymous session returned 401 with private, no-store headers. Repeated public event requests went from a cache miss to a hit.
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
The iPhone image actions open the native share menu with the original photo or certificate PNG. People can also press and hold the image or open the menu again. PDF and other device downloads stay direct. Access checks and setup are unchanged. Lint, typecheck, 738 unit tests, 854 integration tests, 176 browser scenarios and the Cloudflare build passed. Code hygiene review kept the comment explaining the browser time limit on a tap. Native testing used a simulator. iOS controls the final save and can change JPEG metadata. Before the page becomes interactive the link still works as a direct download.
<!-- SECTION:FINAL_SUMMARY:END -->
