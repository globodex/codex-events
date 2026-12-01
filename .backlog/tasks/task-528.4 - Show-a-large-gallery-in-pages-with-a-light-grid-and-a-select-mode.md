---
id: TASK-528.4
title: Show a large gallery in pages with a light grid and a select mode
status: In Progress
assignee:
  - '@claude'
created_date: '2026-12-01T17:14:00Z'
updated_date: '2026-12-01T18:36:00Z'
labels: []
milestone: m-3
dependencies: []
parent_task_id: TASK-528
type: feature
ordinal: 249000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Last step of the gallery rebuild (TASK-528). The gallery page reads every photo of the event in one answer and renders one tall card per photo, with the file name, the download and, for the people who manage the gallery, two switches and the delete button on every card. With 736 photos the page is about 700,000 px tall on a phone, and choosing highlights means flipping switches one photo at a time. Alex accepted this outline on 2026-12-01: the list comes in pages and loads the next page near its end; the grid shows only pictures, several per row on a phone; highlight, public, hide and delete move to a select mode that works on many photos at once. Alex sees the new page before it is released.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [ ] #1 The gallery page reads photos in pages and loads the next page when the person nears the end of the list
- [ ] #2 The counts of the gallery views come from the server and are right before all pages are loaded
- [ ] #3 An upload answer holds only the photos it added, not the whole gallery
- [ ] #4 The grid shows only pictures, with more than one per row on a phone
- [ ] #5 The people who manage the gallery can select many photos and highlight them, show them on the public page, hide them or delete them in one step
- [ ] #6 Everything a person can do with one photo today is still possible: open it, download the original, see its date, and for the people who manage the gallery see its file name and who added it
- [ ] #7 Alex has seen the new page and agreed before the release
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

## Implementation Plan

<!-- SECTION:PLAN:BEGIN -->
Step 1 (the list on the server): `GET /api/events/:eventId/photos` answers in pages with `page` and `page_size` (default 60, at most 100), the paging names that the teams list already uses. `view` selects a named list: `event-team`, `highlighted`, `not-highlighted`, `public`, or `participants`; without it the list holds every photo. `meta` carries `page`, `pageSize`, `total` and `viewCounts`. The order is the photo time and then the id, so photos with the same time keep their place between pages. The gallery page still reads its own page contract in this step.
Step 2 (the page): the gallery page reads its first page and the counts in its one page read and loads further pages from the list route. Open with Alex before this step: where the photos of participants go once the list of the event team grows by itself, and whether a select mode for many photos is still wanted next to the switches on each card (TASK-528.5).
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
On 2026-12-01 Alex asked for a compact card with the two switches on one line (TASK-528.5, released in v1.34.0). The switches on each card therefore stay; a select mode would come on top of them, so it is asked again before it is built.

Step 1 is done (2026-12-01): the photo list route answers in pages with named lists and counts. Validation: lint, typecheck, unit (727), integration (810), full BDD (155 + 1). The browser step that reads the cache headers of a picture used `currentSrc`, which is empty while a picture loads; under load it then asked for the page itself and found no headers. It uses `src` now.

Correction to the note above: the integration run of step 1 had 814 tests, not 810.
<!-- SECTION:NOTES:END -->
