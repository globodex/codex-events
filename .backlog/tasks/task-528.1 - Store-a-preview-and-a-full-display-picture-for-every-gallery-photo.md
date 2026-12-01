---
id: TASK-528.1
title: Store a preview and a full display picture for every gallery photo
status: Done
assignee:
  - '@claude'
created_date: '2026-12-01T17:13:00Z'
updated_date: '2026-12-01T19:18:00Z'
labels: []
milestone: m-3
dependencies: []
parent_task_id: TASK-528
type: feature
ordinal: 246000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
First step of the gallery rebuild (see TASK-528 for the reasons). Today the 720 px preview and the 2400 px full display picture of a gallery photo are made by Cloudflare Images on every request. This step makes them once and stores them in R2 next to the original, without changing how photos are read yet, so it can ship and be checked in production before reading depends on it. It also records a SHA-256 fingerprint of each uploaded file, which the later duplicate check needs; reading every old original once for both jobs avoids a second pass over about 2 GB. Photos from before this change (1,354 in production on 2026-12-01) get their stored pictures and fingerprint from the scheduled Worker, which already runs every 5 minutes; no new queue or operator setup is wanted.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 Adding a photo stores a 720 px preview and a 2400 px full display picture as WebP next to the original before the photo is listed
- [x] #2 An upload that fails leaves no original and no stored picture behind
- [x] #3 Removing a photo also removes its stored pictures through the managed media cleanup
- [x] #4 Every new photo row records when its stored pictures were written and the SHA-256 fingerprint of the uploaded file
- [x] #5 The scheduled Worker writes the stored pictures and the fingerprint of photos from before this change, a bounded number per run, and tries a photo that failed again in a later run
- [x] #6 Previews, full views and downloads answer as before while old photos still wait for their stored pictures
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
1. Migration 0097 adds `variants_stored_at` and `content_sha256` to `event_photos`; schema.ts and schema-outline.md follow.
2. New module `server/domains/events/photo-stored-variants.ts` owns the two variants (sizes, quality), their R2 keys (key of the original plus `.preview.webp` or `.full-display.webp`), making and storing them with the Images binding, the SHA-256 fingerprint, and the run for old photos. photos.ts takes the variant table and the Images helpers from it.
3. The upload route stores the original and the two variants for every file before it inserts the rows, stages all three keys for the rollback, and writes `variants_stored_at` and `content_sha256` with the row. No queue: the photo is complete when it is listed.
4. The managed-media cleanup consumer deletes the two variant keys together with the original of an `event_photo`.
5. A new plugin on the existing scheduled hook (every 5 minutes) calls the run for old photos: at most 200 photos read per run, one photo at a time, at most three minutes, failures logged and left waiting. A photo removed while its variants are made gets them removed again.
6. Reading stays as it is in this step. The read path changes in TASK-528.2, after production shows no photo without variants.
7. Tests: upload stores both variants and the fingerprint; rollback counts three files per photo; cleanup deletes three keys; integration test of the run (stored, failed and retried, time limit, removed meanwhile); boundary test lists the new plugin.
8. Validation: lint, typecheck, unit, integration, full BDD. After the release: watch the run in the production logs and count the waiting photos read-only.
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Research on 2026-12-01. Production holds 1,354 photos in 3 events (736, 595 and 23), every row with an object key; the fill-in therefore makes 2,708 stored files. `cf images stats` shows no paid image storage, and I could not read the plan for image transformations: on the free plan Cloudflare allows 5,000 different transformations per month and answers 9422 after that, so the fill-in fits either way. Cron Triggers run every 5 minutes; Cloudflare documents 15 minutes of wall time and 30 seconds of CPU time per run for such a trigger on the paid plan. The framework starts the scheduled hooks inside `waitUntil`, and hooks run one after the other, so the new hook catches its own errors and works for at most three minutes.

Decisions. (1) The two variants are made inside the upload request and not in a queue: a new queue needs new repository variables, a new consumer and a waiting state in the gallery, and the upload sends at most five files per request, so Cloudflare Images gets two requests at a time. (2) The variant keys follow from the key of the original, so no column holds them and the cleanup consumer finds them without a database read. (3) `variants_stored_at` is the marker that the scheduled run reads; `content_sha256` is recorded in the same pass because the run reads every old original anyway. (4) Reading is not touched in this step, so the release cannot break the gallery of an event whose photos still wait.
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Every gallery photo now gets a 720 px preview and a 2400 px full display picture in WebP, made once by Cloudflare Images inside the upload request and stored in R2 next to the original, under the key of the original plus .preview.webp and .full-display.webp. The upload also records the SHA-256 fingerprint of the file and when the pictures were written (migration 0097). A failed upload removes all three files of each photo, and the managed media cleanup removes the two pictures together with the original of a removed photo. Photos from before this change got their pictures and fingerprints from a run on the scheduled Worker, at most three minutes per run and one photo at a time. Released in v1.34.0 on 2026-12-01 at 19:10. In production the run started at 19:15 and finished at 20:08: 11 runs wrote the pictures of all 1,354 photos, with no failure, and a spot check of six photos in the bucket found the original and both pictures for each. The run and its plugin were removed again in TASK-528.2, because every upload now stores the pictures. Docs: schema-outline.md, domain-model.md, tech-stack.md, api-surface.md, testing-strategy.md. Validation: lint, typecheck, unit (728), integration (806), full BDD (152 + 1). Risk: an upload now needs Cloudflare Images to make two pictures per photo, so it fails when Images fails; on the free Images plan that happens after 5,000 different transformations in a month. I could not read which plan the account has.
<!-- SECTION:FINAL_SUMMARY:END -->
