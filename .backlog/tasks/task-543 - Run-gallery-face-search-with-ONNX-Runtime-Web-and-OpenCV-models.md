---
id: TASK-543
title: Run gallery face search with ONNX Runtime Web and OpenCV models
status: Done
assignee:
  - '@codex'
created_date: '2026-12-16T22:06:27Z'
updated_date: '2026-12-16T22:19:11Z'
field_updated_at:
  content: '2026-12-16T22:19:11.951Z'
  status: '2026-12-16T22:19:11.951Z'
labels: []
dependencies: []
modified_files:
  - OPERATOR.md
  - app/assets/models/face_detection_yunet_2026may.onnx
  - app/assets/models/face_recognition_sface_2021dec_int8.onnx
  - app/components/account/events/AccountEventGalleryPanel.vue
  - app/components/account/events/molecules/GallerySelfie.vue
  - app/composables/useGalleryFaceSearch.ts
  - app/domains/events/gallery-face.worker.ts
  - app/pages/third-party-notices.vue
  - bun.lock
  - docs/domain-model.md
  - docs/tech-stack.md
  - docs/testing-strategy.md
  - nuxt.config.ts
  - package.json
  - public/third-party-notices.generated.json
  - public/gallery-model-notices.txt
  - tests/bdd/features/authenticated/participant-photos.feature
  - tests/bdd/fixtures/README.md
  - tests/bdd/fixtures/astronaut.png
  - tests/bdd/fixtures/grace_hopper.jpg
  - tests/bdd/steps/participant-photos.steps.ts
ordinal: 266000
workflow_history:
  - at: '2026-12-16T22:06:28Z'
    status: In Progress
  - at: '2026-12-16T22:15:54Z'
    checked: {ac: [1, 2, 3], dod: [1, 2, 3, 4, 5, 6, 7]}
  - at: '2026-12-16T22:19:11Z'
    from: In Progress
    status: Done
    checked: {ac: [4], dod: [8]}
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Use the maintained browser runtime with YuNet and SFace for all authorized gallery viewers. Keep processing local and let people set up their selfie again when their saved face is incompatible.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 Serve runtime and models from the app on demand, include license texts, and remove the archived package and TensorFlow dependencies.
- [x] #2 Search matches people in group photos, skips hidden photos and keeps selfies, saved faces and matches on device.
- [x] #3 Incompatible patterns cannot be used for matching. Users can replace them, remember a new face by account and event, and forget it.
- [x] #4 Validate on Chromium and WebKit and verify the production release.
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
1. Bundle the tested model files, license notices and ONNX Runtime Web worker.
2. Handle incompatible saved patterns per account and event. Keep search private and available to every authorized gallery viewer.
3. Exercise real matching, migration and the gallery with isolated browser accounts. Validate and publish to main and production.
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Bundled ONNX Runtime Web 1.31.1 with the OpenCV Zoo YuNet and quantized SFace files. Both hashes match the pinned upstream copies. SFace uses the OpenCV cosine threshold of 0.363. Only the confirmed reference can leave the worker as a vector. Stored references identify the model. Incompatible references are removed for the current browser account and event only.

Lint, typecheck, 738 unit tests, 853 integration tests, 173 browser scenarios and the Cloudflare build passed. Four face search scenarios passed on mobile WebKit. Extra isolated checks covered all staff, mentor, judge and admin roles, access boundaries, loading models on demand and clearing only the incompatible pattern. Both Chromium and WebKit ran the compiled worker using four local assets with no external requests. The scoped codehygiene review had no findings.
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Released commit 7e1d96fa as v1.47.0. ONNX Runtime Web, YuNet and SFace run on the device. Opening an event gallery removes an incompatible face only for that account and event. Its owner needs to take or choose a new selfie in that browser. All project checks and the production build passed. The published worker, WebAssembly runtime and both model files matched the local build byte for byte. The published files ran in isolated Chromium and WebKit checks with zero external requests. Anonymous session isolation and model notices were verified on codex-events.com. Matching remains an estimate. Deployment succeeded at https://github.com/globodex/codex-events/actions/runs/49918683405.
<!-- SECTION:FINAL_SUMMARY:END -->
