---
id: TASK-528.3
title: Skip photos that are already in the gallery
status: To Do
assignee:
  - '@claude'
created_date: '2026-12-01T17:14:00Z'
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
- [ ] #1 A file whose content is already in the gallery of the event is not stored again
- [ ] #2 Two files with the same content in one upload are stored once
- [ ] #3 The upload answer says which files were added and which were skipped, and the page tells the person how many photos were already in the gallery
- [ ] #4 A skipped file does not count toward the photo limit of a participant
<!-- AC:END -->

## Definition of Done
<!-- DOD:BEGIN -->
- [ ] #1 Canonical docs were updated or confirmed unchanged
- [ ] #2 Code behavior matches canonical docs
- [ ] #3 Relevant validation commands pass
- [ ] #4 Tests were added or updated when behavior changed
- [ ] #5 Test gaps are documented when automation is not practical
- [ ] #6 Config and developer workflow docs were updated when setup changed
- [ ] #7 Auth and permissions changes follow the documented platform model
- [ ] #8 Risks and follow ups are recorded in the task summary
<!-- DOD:END -->
