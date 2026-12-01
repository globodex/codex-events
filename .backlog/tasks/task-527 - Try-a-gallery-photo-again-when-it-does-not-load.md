---
id: TASK-527
title: Try a gallery photo again when it does not load
status: Done
assignee:
  - '@claude'
created_date: '2026-12-01T16:47:00Z'
updated_date: '2026-12-01T17:09:00Z'
labels: []
milestone: m-3
dependencies: []
type: bug
ordinal: 244000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
On 2026-12-01 Alex opened the gallery of the Vienna Build event (736 photos) on his phone and some photos showed the browser's mark for a broken picture. The production request logs show the cause: the phone asked for about 700 previews within 15 seconds, and Cloudflare Images failed 98 of them (79 with its error code 9527, which its docs do not list, and 19 with a temporary error). The other 1,342 preview requests of that day worked, and the same photos load when they are requested again. The photo card asks for a preview once and has no state for a failure, so a failed photo stays broken until the whole page is loaded again. The card is shared by the protected gallery and the public gallery. Not part of this task: making previews once at upload, keeping them in the browser, and paging the list. Alex has not decided on that rebuild.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 A gallery photo whose preview did not load is requested again by the page, without any action of the person
- [x] #2 While the page waits to request a preview again, the photo shows its empty frame and not the browser's mark for a broken picture
- [x] #3 A preview that still does not load after the automatic tries shows that the photo did not load, with the action Try again
- [x] #4 Try again requests the preview again and shows the photo when it loads
- [x] #5 A photo whose preview loads at once looks and behaves as before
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
1. EventGalleryPhotoCard.vue: the preview has three states (loading, pausing before the next try, failed). On an image error the card waits 2, then 4, then 8 seconds, each plus a random part of up to one second so that many cards do not ask again in the same moment, and renders the img again, which requests the same address again. After the third automatic try the card shows a tile "Photo did not load" with "Try again" in place of the picture. A new preview address (a visibility change gives a photo a new revision) starts fresh, as AppAvatar does for its picture.
2. BDD scenario in participant-photos.feature: a photo of the event team whose preview fails once loads by itself, and a preview that keeps failing shows Try again, which loads it.
3. Validation: lint, typecheck, unit tests, BDD. Browser check of the waiting frame, the failed tile and the recovered photo at two widths in both themes.
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Evidence for the cause (production request logs, read on 2026-12-01 with `cf o11y telemetry query`): between 17:27:30 and 17:27:45 an iPhone sent 701 preview requests; 603 answered 200 and 98 answered 500. The app logged "Unhandled API error" for the 98: 79 with Cloudflare Images error code 9527 and 19 with an error marked retryable. In the same 24 hours the image route answered 1,342 times with 200. In desktop Chrome a fast scroll loaded 189 of 189 previews, with at most 42 requests at the same time.

Implementation: only EventGalleryPhotoCard.vue changed in the app. The card keeps one state for its preview (loading, pausing, failed). The picture is not rendered while the card pauses, so rendering it again makes the browser request the same address again. The card needs no new query parameter, which the public image route would refuse. The button is an AppButton without an icon, because an icon is one more request at a moment when requests fail. The card also looks once at the picture it starts with, because the public event page comes from the server and a preview can fail before the card listens.

Checked in a real browser (Chromium through the BDD server, plain test pictures): the empty frame while pausing and the failed state with Try again for event staff and for a participant, at 1600 px and 390 px, in dark and light. On the public event page a preview failed 118 ms after the page started and the page was interactive after 361 ms; the gallery asked again and showed the photo (two requests).
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
A gallery photo whose preview does not load is now requested again by the page: three times, after pauses of about 2, 4 and 8 seconds, each with a random part so that many failed photos do not ask again in the same moment. While it waits, the photo shows its empty frame. A preview that still fails shows "Photo did not load" with "Try again". The protected gallery and the public gallery share the card, so both behave this way. Why: on 2026-12-01 an iPhone requested about 700 previews in 15 seconds and Cloudflare Images failed 98 of them; those photos stayed broken until the page was loaded again. Docs: domain-model.md (EventPhoto) and testing-strategy.md updated. Tests: one new browser scenario (participant-photos.feature, @task-527) covers the automatic request after one failure and Try again after four failures. Test gap: a preview that fails on the public page before the page is interactive was checked once in the browser (failure after 118 ms, interactive after 361 ms, photo shown after a second request), not with a kept scenario, because it needs a public photo fixture. Validation: lint, typecheck, unit (727), full BDD (152 + 1). Risk and limit: this change does not remove the cause. Every preview is still resized on every view, so a fast scroll through a big gallery can still fail many previews at once; they now recover by themselves. Alex asked on 2026-12-01 for the rebuild that removes the cause (pictures made once at upload, pages, a lighter grid); it is tracked in its own tasks.
<!-- SECTION:FINAL_SUMMARY:END -->
