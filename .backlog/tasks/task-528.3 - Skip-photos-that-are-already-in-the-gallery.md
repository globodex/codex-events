---
id: TASK-528.3
title: Skip photos that are already in the gallery
status: Done
assignee:
  - '@claude'
created_date: '2026-12-01T17:14:00Z'
updated_date: '2026-12-01T17:51:00Z'
labels: []
milestone: m-3
dependencies: []
parent_task_id: TASK-528
type: feature
ordinal: 248000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Third step of the gallery rebuild (TASK-528). An upload of a whole archive runs for many minutes in batches of five files, and a batch that fails or is sent again today stores its photos twice; the only way to notice is to count the gallery. The fingerprint that the first step records for every photo lets the upload recognise a file whose content the gallery of the event already holds.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 A file whose content is already in the gallery of the event is not stored again
- [x] #2 Two files with the same content in one upload are stored once
- [x] #3 The upload answer says which files were added and which were skipped, and the page tells the person how many photos were already in the gallery
- [x] #4 A skipped file does not count toward the photo limit of a participant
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
1. Migration 0098 adds an index on `event_id` and `content_sha256`; schema.ts follows.
2. The upload route checks every file and takes its fingerprint first. `splitOffPhotosAlreadyInGallery` (photos.ts) then separates new files from files whose fingerprint a photo of the event already has, or that came earlier in the same request. Only new files count toward the limit of a participant, get their size read, and are stored.
3. The upload answers with `{ added: [{ id, fileName }], skipped: [{ fileName }] }` instead of the whole gallery list. The page does not use the list: it reads the gallery again after an upload.
4. The page adds up added and skipped photos over its batches and tells the person (`describeEventGalleryUpload` in app/domains/events/gallery.ts).
5. Tests: integration tests for a file already in the gallery, twice in one request, and the participant limit; a unit test for the wording; a browser scenario that adds the same photo twice. The upload helpers of the tests give every file other bytes.
6. Validation: lint, typecheck, unit, integration, full BDD.
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Decisions. The upload answers with the photos it added and the files it left out, and no longer with the whole gallery list: the page never used the list (it reads the gallery again after an upload), and with 736 photos every batch of five files carried all 736 records back. Photo uploads are not part of the MCP operations, so only the page and the tests read this answer. Two uploads of the same file at the very same moment can still both be stored, because the check is a read before the insert; the page sends its batches one after the other, so this needs two people adding the same file at once.

The upload helpers of the integration tests and of the browser tests sent the same bytes under different names. They now give every file other bytes.
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
An upload leaves out a file whose content the gallery of the event already holds, and a file that comes twice in one request. The check compares SHA-256 fingerprints, so a changed file name does not hide a duplicate. Left-out files do not count toward the photo limit of a participant. The upload answers with the photos it added and the files it left out, and the page tells the person, for example "The gallery now includes 12 new photos. 3 photos were already in the gallery." Why: an archive upload runs in batches of five for many minutes, and a batch that was sent again stored its photos twice. Docs: api-surface.md, domain-model.md, schema-outline.md, testing-strategy.md. Migration 0098 adds the lookup index. Tests: integration tests for a file already in the gallery, twice in one request and the participant limit; a unit test for the wording; a browser scenario that adds the same photo twice (@task-528-3). Validation: lint, typecheck, unit (729), integration (809), full BDD (154 + 1). Limits: photos from before TASK-528.1 are recognised only after the scheduled Worker has recorded their fingerprints; two uploads of the same file at the same moment can still both be stored.
<!-- SECTION:FINAL_SUMMARY:END -->
