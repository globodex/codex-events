---
id: TASK-528
title: Rebuild the event gallery for large photo archives
status: To Do
assignee:
  - '@claude'
created_date: '2026-12-01T17:13:00Z'
labels: []
milestone: m-3
dependencies: []
type: feature
ordinal: 245000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
On 2026-12-01 the gallery of the Vienna Build event got 720 photographer photos (736 in total; production holds 1,354 photos in 3 events). The gallery was built for a handful of photos, and three things break down at this size. (1) Every preview and every full view is resized again on every request: the route reads the 1 to 4 MB original from R2 and calls Cloudflare Images, and nothing is stored or kept by the browser. A fast scroll on a phone sent about 700 preview requests in 15 seconds and Cloudflare Images failed 98 of them (TASK-527 has the log evidence and added the retry). (2) The page reads and renders every photo in one list with all controls on every card, and each upload request answers with the whole gallery. (3) A file that is sent twice is stored twice. Alex saw an outline of a rebuild in seven points and decided on 2026-12-01: "Do the whole rebuild". The subtasks carry the steps in the order they ship. Decisions that hold for all of them: the two display pictures are made inside the upload request, so a photo is complete as soon as it is listed and no new queue is needed; photos from before the change get their pictures from the scheduled Worker, and reading switches to stored pictures only after production shows none waiting; a protected picture may be kept by the person's own browser but never by Cloudflare.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [ ] #1 Every subtask is done and released
- [ ] #2 A fast scroll through a gallery of several hundred photos makes no request to Cloudflare Images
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
