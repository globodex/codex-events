---
id: TASK-528.5
title: Make the gallery photo card compact
status: To Do
assignee:
  - '@claude'
created_date: '2026-12-01T17:27:00Z'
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
- [ ] #1 A photo is shown as its picture: the file name (only for the people who manage the gallery), the date and who added it stand over the bottom of the picture on hover or keyboard focus, and always on a screen without hover
- [ ] #2 The download of the original is a button with a download icon on the picture
- [ ] #3 The photo viewer shows its previous and next arrows on touch screens too
- [ ] #4 For the people who manage the gallery, the Highlight and Public switches stand on one line with short labels, and the longer explanation of each appears on hover
- [ ] #5 Hide or Show, and Delete, stay on the card for the people who manage the gallery
- [ ] #6 A photo whose preview did not load still shows Photo did not load with Try again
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
