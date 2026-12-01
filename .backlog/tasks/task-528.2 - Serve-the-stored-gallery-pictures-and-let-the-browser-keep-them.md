---
id: TASK-528.2
title: Serve the stored gallery pictures and let the browser keep them
status: To Do
assignee:
  - '@claude'
created_date: '2026-12-01T17:13:00Z'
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
- [ ] #1 Preview and full display responses of the protected and the public gallery send the stored picture and make no call to Cloudflare Images
- [ ] #2 A protected preview or full display response lets the person's own browser keep the picture, and tells Cloudflare to store nothing
- [ ] #3 Downloads of the original and every error response of the image routes stay no-store
- [ ] #4 The central cache policy, AGENTS.md and the canonical docs name this one exception, and a test shows that no other protected API response becomes cacheable
- [ ] #5 The read-time resize code for gallery photos and the scheduled fill-in for old photos are removed
- [ ] #6 A read-only count on the production database shows no photo without stored pictures before the release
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
