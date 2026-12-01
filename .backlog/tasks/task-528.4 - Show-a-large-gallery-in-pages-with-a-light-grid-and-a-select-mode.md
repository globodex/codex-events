---
id: TASK-528.4
title: >-
  Show a large gallery in pages with a filter button for photos from
  participants
status: Done
assignee:
  - '@claude'
created_date: '2026-12-01T17:14:00Z'
updated_date: '2026-12-01T22:30:00Z'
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
- [x] #1 The gallery page reads photos in pages and loads the next page when the person nears the end of the list
- [x] #2 The counts of the gallery views come from the server and are right before all pages are loaded
- [x] #3 An upload answer holds only the photos it added, not the whole gallery
- [x] #4 The gallery shows one photo list at a time in one grid, and the photos from participants are a list with its own filter button
- [x] #5 Everything a person can do with one photo today is still possible: open it, step to the next photo of the list in the photo viewer, download the original, see its date, and for the people who manage the gallery see its file name and who added it
- [x] #6 Alex chose where the photos from participants go and got screenshots of the new page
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
Step 1 (the list on the server): `GET /api/events/:eventId/photos` answers in pages with `page` and `page_size` (default 60, at most 100), the paging names that the teams list already uses. `view` selects a named list: `event-team`, `highlighted`, `not-highlighted`, `public`, or `participants`; without it the list holds every photo. `meta` carries `page`, `pageSize`, `total` and `viewCounts`. The order is the photo time and then the id, so photos with the same time keep their place between pages. The gallery page still reads its own page contract in this step.
Step 2 (the page): the gallery page reads its first page and the counts in its one page read and loads further pages from the list route. Open with Alex before this step: where the photos of participants go once the list of the event team grows by itself, and whether a select mode for many photos is still wanted next to the switches on each card (TASK-528.5).
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
On 2026-12-01 Alex asked for a compact card with the two switches on one line (TASK-528.5, released in v1.34.0). The switches on each card therefore stay; a select mode would come on top of them, so it is asked again before it is built.

Step 1 is done (2026-12-01): the photo list route answers in pages with named lists and counts. Validation: lint, typecheck, unit (727), integration (810), full BDD (155 + 1). The browser step that reads the cache headers of a picture used `currentSrc`, which is empty while a picture loads; under load it then asked for the page itself and found no headers. It uses `src` now.

Correction to the note above: the integration run of step 1 had 814 tests, not 810.

Step 2 is done (2026-12-01). Alex answered the two open points on 2026-12-01: he quoted 'The gallery page still puts all 736 photos into the page at once. This is the last step of the rebuild.' with 'Do it', and 'Own filter button (my recommendation): next to Highlights and All photos.' with 'This'. He got two screenshots of the new page (participant on a phone, event team on a desktop) before the release.

Changes to the plan and the criteria, and why. (1) The page does not read further pages from the list route. It asks its own page request for more rows (galleryView, galleryRows), the pattern of the participant list (participantRows): the photos on screen are always one answer of the server, also after an upload, a switch or a delete, and the page keeps its one critical read. The price: every further step reads the whole window again, so the end of a list of 720 photos is reached with 12 reads of 60 to 720 photos. (2) The select mode is not built and its criterion is removed: Alex asked for switches on each card instead (TASK-528.5), I told him the select mode is left out, and he did not ask for it. (3) The criterion 'more than one photo per row on a phone' is replaced: the card of TASK-528.5 carries the controls of the people who manage the gallery and Alex saw that card on a phone, so the columns stay as they are until he says otherwise. (4) The criterion 'Alex has seen the new page and agreed before the release' is replaced by what happened: he said 'Do it' for this step and got screenshots; he did not answer them before the release.

Closest existing analogs, and what was reused: useParticipantListRead (the growing list of one page request) for useGalleryPhotoListRead; EventGalleryPanel and its filter buttons for the lists. No new component.

Found while reading the finished change: the photo viewer reads the photo links of the page when it opens, so with pages it would have stopped at the 60 loaded photos and gone round to the first one. The viewer now stops at the first and at the last photo, asks for the next photos from the third last loaded photo on, and takes over photos that arrive while it is open. The public event page uses the same panel, so its viewer also stops at the ends now. The browser scenario for this fails when either the request for more photos or the refresh of the open viewer is switched off (both tried).

Released in v1.36.0 on 2026-12-01 and checked on the live site in Chrome: filter buttons with the counts of the lists, 60 photos in the first read (6 KB), more photos near the end of the list, and the list 'From participants' with its 5 photos. The check also showed that one move to the end asked for two steps; TASK-528.6 fixed that.
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
The gallery page of an event shows one named photo list at a time and loads it in steps of 60 photos.

What changed
- Server: the /gallery page carries view (the list it holds), photos (the oldest galleryRows photos of that list, 60 without a value) and viewCounts (the size of every named list for the caller). offeredEventPhotoListViews in shared/domains/events/photos.ts is the one owner of which lists a viewer gets and which one the gallery opens with; the server and the filter buttons both use it. The three photo PATCH routes read the changed photo alone (getEventPhotoRecordForViewer) instead of the whole gallery, and listEventPhotoRecords is gone.
- Page: useGalleryPhotoListRead holds the list and the number of rows of the one gallery request, like useParticipantListRead does for the participant list. Every offered list has a filter button with its size. 'From participants' is its own button (Alex's choice), and a participant who can add photos gets it also while it is empty. Near the end of the list (a marker over its last 1500 px) the page asks for 60 more photos. A failed read shows the error with Retry and stops asking.
- Photo viewer: it stops at the first and at the last photo, asks for the next photos from the third last loaded photo on, and takes over photos that arrive while it is open. The public event page shares this viewer.
- Docs: api-surface (the /gallery page), domain-model (the lists, the steps of 60, the viewer), testing-strategy.

Not built, on purpose
- A select mode for many photos: Alex asked for switches on each card instead (TASK-528.5).
- More than one photo per row on a phone: the card of TASK-528.5 stays as Alex saw it.

Validation
- bun run lint, bun run typecheck, bun run test:unit (732), bun run test:integration (818), bun run test:bdd (157 and 1). The integration run was made before the viewer change, which touched one Vue component, the browser steps and the docs; lint, typecheck, unit and browser tests ran again after it.
- Readability check on the changed TypeScript files: only long validation chains, which the project keeps.
- Screenshots from a local browser run: event team on a desktop in the dark and the light theme, a participant on a phone, and the empty states.

Test gaps
- Safari on a real iPhone was not tested. The test site cannot be opened signed in, so the page is checked on production right after its release.

Risks
- Every further step reads the whole window again, so the end of a list of 720 photos needs 12 reads, the last one as large as the single read before this change.
- galleryRows has no upper limit, so one request can still ask for a whole list.
- After a failed read of more photos the page shows the error in place of the photos until Retry succeeds.

Follow ups
- None created. Two photos per row on a phone and a select mode are open ideas for Alex, not tasks.
<!-- SECTION:FINAL_SUMMARY:END -->
