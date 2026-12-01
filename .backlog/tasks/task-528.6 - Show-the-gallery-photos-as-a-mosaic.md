---
id: TASK-528.6
title: Show the gallery photos as a mosaic
status: Done
assignee:
  - '@claude'
created_date: '2026-12-01T21:52:00Z'
updated_date: '2026-12-01T22:30:00Z'
labels: []
milestone: m-3
dependencies: []
parent_task_id: TASK-528
type: feature
ordinal: 251000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
On 2026-12-01 Alex sent a screenshot of the event gallery on a desktop and asked: 'can you make the gallery a proper mosaic layout?'. The gallery lays its photo cards out in rows. A row is as tall as its tallest card, so a portrait photo leaves a large empty space under the landscape photos next to it. The photos of a list should stand in columns instead: every photo keeps its shape, and the next photo goes into the column that is the shortest. The list still loads in steps of 60, so a photo must keep its place when more photos arrive, and the photo viewer must still lead through the photos in the order of the list.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 A photo next to a taller photo is followed by the next photo without waiting for the taller photo to end
- [x] #2 A photo keeps its place when more photos of the list are loaded
- [x] #3 The photo viewer leads through the photos in the order of the list, also into photos that load while it is open
- [x] #4 A phone shows two photos next to each other to a participant, and one photo with its controls to the people who manage the gallery
- [x] #5 Nearing the end of a list asks for one step of photos, not two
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

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Closest existing analog: the photo grid of EventGalleryPanel, which stays the owner of the layout. No new component. Why not a CSS grid with row spans: Firefox stops a grid at 10,000 lines, and a list of several hundred photos needs more rows than that when a row is small enough for exact heights. Why not CSS columns: they fill one column after the other and move every photo when more photos arrive.

The photo viewer no longer reads the photo links of the page, because the mosaic keeps them in the order of its columns. It takes its photos from the photo list (PhotoSwipe filters numItems and itemData) and is opened by a click handler on the mosaic. So its photo numbers are always the numbers of the list, also when a card shows no picture.

Found on the live site after v1.36.0 (2026-12-01): one move to the end of the list asked for two steps of photos (reads with 120 and then 180 rows). The panel kept 'near the end' as a value and asked again when the answer arrived, before the browser had said that the end was far away again. The marker at the end of the list is now made anew for every change of the photo count and the panel asks only when a marker comes on screen. The scenario for this fails with the old logic (tried: 130 instead of 120 photos).

Released in v1.37.0 on 2026-12-01 and checked on the live site in Chrome (event team view, 1512 px wide): four columns that end within 100 px of each other after 120 photos; one move to the end of the list asked for one step (60 to 120 photos, one read); the photo viewer led from photo 1 to the top photos of the second and the third column, which are photos 2 and 3 of the list, and its arrow to the previous photo was off at photo 1.
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
The photos of a gallery list stand in the columns of a mosaic.

What changed
- splitPhotosIntoMosaicColumns (app/domains/events/gallery.ts) puts every photo into the column that is the shortest when its turn comes. A photo keeps its column when more photos are added after it.
- EventGalleryPanel measures its own width and chooses 1 to 4 columns. For the people who manage the gallery a column is at least 270 px wide because of the controls under each picture; pictures without controls get one column more on a narrow screen, so a participant sees two photos next to each other on a phone. Until the panel is measured (server rendering of the public page, first moment in the browser) it uses the layout of a phone.
- The photo viewer takes its photos from the photo list instead of the page, so it keeps the order of the list. It still stops at the first and the last photo and asks for more photos near the last loaded one.
- The end-of-list marker asks for one step of photos per approach (it asked for two before).
- EventGalleryPhotoCard hides its caption on a card narrower than 16rem; the download button stays.
- The long test gallery has 130 photos of two shapes.
- Docs: domain-model (mosaic, phone columns), testing-strategy.

Validation
- bun run lint, bun run typecheck, bun run test:unit (732), bun run test:bdd (159 and 1). bun run test:integration was not run again: this change touches no server code, and the suite passed (818) on the same server code before TASK-528.4 was released.
- New browser scenarios: the mosaic (a photo starts next to a taller photo and keeps its place when more photos load), the columns on a phone for a participant and for event staff, one step of photos per approach of the end. The viewer scenario now opens photo 60 by name and expects photo 61.
- Screenshots from a local browser run with numbered placeholder pictures: event team at 1440 px and 1800 px, participant at 1440 px and on a phone, event team on a phone, in the dark and the light theme.
- No unit test for splitPhotosIntoMosaicColumns: its cognitive score is 1 (cccc), and the browser scenarios exercise it.

Test gaps
- Safari on a real iPhone was not tested.

Risks
- The keyboard order of the photos follows the columns, not the order of the list.
- While a window is resized, photos can change their column.
- The public event page renders the phone layout on the server and changes to the measured layout in the browser.
- The two numbers the mosaic uses for the height of a card (gap 12 px, controls 52 px) only steer the balance of the columns.

Follow ups
- None created.
<!-- SECTION:FINAL_SUMMARY:END -->
