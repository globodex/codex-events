---
id: TASK-528
title: Rebuild the event gallery for large photo archives
status: Done
assignee:
  - '@claude'
created_date: '2026-12-01T17:13:00Z'
updated_date: '2026-12-01T22:30:00Z'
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
- [x] #1 Every subtask is done and released
- [x] #2 A fast scroll through a gallery of several hundred photos makes no request to Cloudflare Images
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

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
The event gallery is rebuilt for large photo archives. All six subtasks are done and released (v1.34.0 to v1.37.0, 2026-12-01).

What is true now
- A photo gets its preview and its full display picture once, when it is added (TASK-528.1). Viewing sends these stored pictures and calls Cloudflare Images for nothing; the person's own browser keeps a protected picture for one day, Cloudflare stores none (TASK-528.2). The 1,354 photos from before the change got their pictures from a scheduled run before reading switched over.
- An upload leaves out a file that the gallery already holds (TASK-528.3).
- The gallery page shows one named list at a time, loads it in steps of 60 photos and offers 'From participants' as its own filter button (TASK-528.4).
- A photo card is the picture with its caption and download button over it, and one line of controls for the people who manage the gallery (TASK-528.5).
- The photos of a list stand as a mosaic, and the photo viewer leads through the list in its order (TASK-528.6).

Evidence
- On the live site a fast scroll through 336 previews answered 200 for every picture after v1.35.0 (before: 98 of 701 failed on a phone, TASK-527). The subtasks hold their own validation records.

Not built, on purpose
- A select mode for changing many photos at once: Alex asked for switches on each card instead.

Risks and limits
- A browser can keep a picture for up to one day after its person lost access to the gallery.
- Uploads need Cloudflare Images for the two display pictures.
- Safari on a real iPhone was not tested.

Follow ups
- None created.
<!-- SECTION:FINAL_SUMMARY:END -->
