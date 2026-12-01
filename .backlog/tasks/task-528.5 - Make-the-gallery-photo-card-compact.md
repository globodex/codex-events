---
id: TASK-528.5
title: Make the gallery photo card compact
status: Done
assignee:
  - '@claude'
created_date: '2026-12-01T17:27:00Z'
updated_date: '2026-12-01T17:38:00Z'
labels: []
milestone: m-3
dependencies: []
parent_task_id: TASK-528
type: feature
ordinal: 250000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Alex asked on 2026-12-01, while the gallery rebuild (TASK-528) was under way, to make the gallery look nicer. Today every photo is a tall card: under the picture stand the file name, the date, who added it, a Download button and, for the people who manage the gallery, two switches with three lines of text each and the Delete button. His wishes, in his words: "use a button with download icon to download the picture, put the name of the file on hover and on top of the picture at the bottom instead of having this massive card. Maybe allow going between pics when opening a pic. And also for staff and admins maybe make the 2 toggles on the same line with a label that explains more on hover only". The photo viewer already holds every photo of the list, but it hides its previous and next arrows on touch screens, so on a phone nothing shows that a person can go on to the next photo. The grid, its columns and the filters stay as they are.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 A photo is shown as its picture: the file name (only for the people who manage the gallery), the date and who added it stand over the bottom of the picture on hover or keyboard focus, and always on a screen without hover
- [x] #2 The download of the original is a button with a download icon on the picture
- [x] #3 The photo viewer shows its previous and next arrows on touch screens too
- [x] #4 For the people who manage the gallery, the Highlight and Public switches stand on one line with short labels, and the longer explanation of each appears on hover
- [x] #5 Hide or Show, and Delete, stay on the card for the people who manage the gallery
- [x] #6 A photo whose preview did not load still shows Photo did not load with Try again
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
1. EventGalleryPhotoCard.vue: the card is the picture. A layer over the bottom of the picture holds the caption (file name for the people who manage the gallery, date, who added it) and the download button with an icon. The caption shows on hover and on keyboard focus, and always on a screen without hover. The marks Hidden, Highlight and Public move over the top of the picture; the people who manage the gallery read Highlight and Public from their switches.
2. The people who manage the gallery get one line under the picture: the Highlight and Public switches with short labels and an AppTooltip each, Hide or Show for a participant photo, and Delete as an icon button.
3. EventGalleryPanel.vue: cards keep their own height in the grid (`items-start`), and one style rule shows the arrows of the photo viewer on touch screens.
4. A browser scenario opens the gallery in a phone browser and goes to the next photo with the arrow.
5. Validation: lint, typecheck, unit, full BDD. Screenshots at 1600 px and on a phone, dark and light, for event staff and for a participant.
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Closest existing pattern: the card itself (EventGalleryPhotoCard.vue) is kept and its content is rearranged; no new component. The switches stay UiSwitch, the buttons are AppButton, the explanation on hover is AppTooltip (as in AdminBuilderMeterRow).

Why the photo viewer did not seem to lead on: it already held every photo of the list, but PhotoSwipe hides its previous and next arrows on touch screens (`.pswp--touch .pswp__button--arrow { visibility: hidden }` in its style sheet), where it expects a swipe. One rule in EventGalleryPanel.vue shows them again.

Decisions. A screen without hover (a phone) always shows the caption, because nothing else would show the file name there. The marks Highlight and Public are not shown to the people who manage the gallery, because their switches show the same. The grid uses `items-start`: without it a short card next to a tall photo got an empty area under its controls.

Checked in a real browser (Chromium through the BDD server, plain test pictures): event staff at 1600 px in dark and light, with and without hover, the tooltip of Highlight, a participant photo with Hide; event staff and a participant on an iPhone 13 screen in dark and light; the photo viewer on the desktop and on the phone, where the next arrow leads from photo 1 to photo 2 of 4.
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
The gallery photo card is now the picture itself. Over the bottom of the picture stand the date and who added the photo, and for the people who manage the gallery also the file name; this caption shows on hover and on keyboard focus, and always on a screen without hover. The download of the original is a button with a download icon on the picture. The people who manage the gallery get one line under the picture: the switches Highlight and Public with short labels and an explanation on hover, Hide or Show for a participant photo, and Delete as an icon button. The photo viewer shows its previous and next arrows on touch screens too; it hid them there, so on a phone nothing showed that a person can go on to the next photo. Cards keep their own height in the grid. Docs: testing-strategy.md names the new browser scenario; the domain rules are unchanged. Tests: a browser scenario opens the gallery in a phone browser and goes to the next photo with the arrow (@task-528-5); the scenarios for hiding a photo and for a failed preview pass with the new card. Test gap: the look of the caption and of the tooltips is checked with screenshots, not with a kept test. Validation: lint, typecheck, unit (728), full BDD (153 + 1). Limits: an explanation on hover does not appear on a phone, so the short labels Highlight and Public must speak for themselves there; the grid, its columns and the filters are unchanged.
<!-- SECTION:FINAL_SUMMARY:END -->
