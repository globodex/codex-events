---
id: TASK-528.2
title: Serve the stored gallery pictures and let the browser keep them
status: Done
assignee:
  - '@claude'
created_date: '2026-12-01T17:13:00Z'
updated_date: '2026-12-01T19:18:00Z'
labels: []
milestone: m-3
dependencies: []
parent_task_id: TASK-528
type: feature
ordinal: 247000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Second step of the gallery rebuild (TASK-528). Once every photo has its stored preview and full display picture, the image routes of the protected and the public gallery send those files and stop calling Cloudflare Images. This removes the cause of the failed previews of 2026-12-01 and makes a preview cost one storage read. Because the address of a picture contains the photo's revision, the person's own browser may keep a protected picture; today every protected response is no-store, so scrolling back up loads every picture again. Alex accepted this exception to the no-store rule on 2026-12-01 as part of the rebuild. The exception covers only the browser of the person: Cloudflare stores no protected picture. Release this only after production shows no photo without stored pictures.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 Preview and full display responses of the protected and the public gallery send the stored picture and make no call to Cloudflare Images
- [x] #2 A protected preview or full display response lets the person's own browser keep the picture, and tells Cloudflare to store nothing
- [x] #3 Downloads of the original and every error response of the image routes stay no-store
- [x] #4 The central cache policy, AGENTS.md and the canonical docs name this one exception, and a test shows that no other protected API response becomes cacheable
- [x] #5 The read-time resize code for gallery photos and the scheduled fill-in for old photos are removed
- [x] #6 A read-only count on the production database shows no photo without stored pictures before the release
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
1. The two image routes (protected and public) read the stored variant of the requested name from R2 and send it. `createEventPhotoVariantResponse` in photos.ts replaces the three read-time response builders; no route calls Cloudflare Images.
2. `server/http/cache-policy.ts` gets the one protected exception: a 200 answer on `/api/events/:eventId/photos/:photoId/image` that carries exactly `Cache-Control: private, max-age=86400, immutable` and `Cloudflare-CDN-Cache-Control: private, no-store` keeps its browser header. The route sets these headers only for a picture whose address names the revision, and adds `Vary: Cookie`. One day is enough for browsing and for coming back the next day, and it bounds how long a browser holds a picture after access was lost.
3. Migration 0099 is the release guard: it inserts the count of photos with a file and without stored variants into a table whose check allows only zero, so the release stops while a photo waits. The table is dropped again.
4. The scheduled fill-in (plugin, run function, its test, its line in the boundary test) is removed. After the guard, no photo without variants can exist: every upload path stores them.
5. AGENTS.md, tech-stack.md, api-surface.md, domain-model.md, schema-outline.md and testing-strategy.md describe stored variants and the exception.
6. Tests: the image route tests put the two variants into the bucket and check bytes, headers and that Cloudflare Images is not called; a cache policy test for the exception and its fail-closed cases; a migration test for the guard; a browser scenario that reads the two cache headers of a picture from the running server.
7. Validation: lint, typecheck, unit, integration, full BDD. Before the release: a read-only count on production must be zero.
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Research. Reading the session does not write the session cookie again (`getSession` of the Auth0 library only reads its store), so `Vary: Cookie` does not make the browser copy useless: the copy is reused as long as the person keeps the same session cookie, and not after they signed out or signed in again. Route tests run the handler without the response hook, so they see the headers of the route; the cache policy tests and the browser scenario run with the hook.

Decisions. (1) One day for the browser copy (`max-age=86400`): the sign-in session bounds the reuse anyway, and a day covers browsing and a return on the next day. (2) The exception is checked in the central hook, not only set in the route: the hook lets the browser header pass only on the image path, for a 200 answer, with exactly the two expected headers. (3) The release guard is a migration, so a release that comes too early stops before the Worker is replaced and production keeps the version that still resizes on request and fills in old photos. (4) `variants_stored_at` stays as the record of when the pictures were made; nothing reads it after this step except the guard.

Validation on 2026-12-01 before the commit: lint, typecheck, unit (727), integration (807), full BDD (155 + 1). The browser scenario read `private, max-age=86400, immutable` and `private, no-store` for a preview from the running server. Not released yet: release v1.34.0 went live on 2026-12-01 at 19:10 with 1,354 photos waiting for their stored variants, and this step is released when a read-only count on production shows none waiting. Migration 0099 stops the release if it comes earlier.
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
The image routes of the protected and the public gallery send the stored preview or full display picture of a photo from R2 and no longer call Cloudflare Images. A picture of the protected gallery whose address names the photo revision carries Cache-Control: private, max-age=86400, immutable and Vary: Cookie, so the person's own browser keeps it for one day; Cloudflare-CDN-Cache-Control stays private, no-store. The central cache policy lets that browser header pass only on the image path, for a 200 answer, with exactly these two headers; AGENTS.md and the docs name the exception. Migration 0099 stops a release while a photo with a file has no stored pictures. The scheduled fill-in of TASK-528.1 is removed. Released in v1.35.0 on 2026-12-01 at 20:14, after a read-only count on production showed no photo waiting. Checked on the live site in Chrome: a preview and a full display picture answer 200 as image/webp with the two cache headers and Vary: Cookie and without a Cloudflare cache status; a download answers as an attachment with private, no-store; the same fast scroll as before the rebuild made 336 preview requests, all 200, with a median of 269 ms and a slowest of 845 ms (before: 379 ms and 3,979 ms for 189 requests, and 98 failures on the phone); in a fresh tab the nine pictures of the first screen came from the browser's own copy and none from the server; the public gallery loads its two photos with its public cache headers. Tests: image route tests with stored variants, a cache policy test for the exception and its fail-closed cases, a migration test for the guard, and a browser scenario that reads the two cache headers from the running server. Validation: lint, typecheck, unit (727), integration (807), full BDD (155 + 1). Limits: a browser that loaded a picture can hold it for up to one day after the person lost access or the photo was hidden; every picture request still makes a sign-in check and several database reads, which is most of the remaining 270 ms; the read step could not be tried on the test site before the release, because the test site needs a sign-in that only Alex can do.
<!-- SECTION:FINAL_SUMMARY:END -->
