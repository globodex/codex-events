---
id: TASK-528.4
title: Show a large gallery in pages with a light grid and a select mode
status: To Do
assignee:
  - '@claude'
created_date: '2026-12-01T17:14:00Z'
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
