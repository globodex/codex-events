---
id: TASK-546
title: Lead people to a LinkedIn post that shows their certificate
status: Done
assignee:
  - '@claude'
created_date: '2026-12-24T09:17:12Z'
updated_date: '2026-12-24T09:21:38Z'
field_updated_at:
  status: '2026-12-24T09:21:38.085Z'
  content: '2026-12-24T09:21:38.085Z'
labels: []
dependencies: []
references:
  - app/components/public/events/molecules/EventCertificateLinkedInDialog.vue
documentation:
  - docs/domain-model.md
type: enhancement
ordinal: 269000
workflow_history:
  - at: '2026-12-24T09:17:13Z'
    status: In Progress
  - at: '2026-12-24T09:21:38Z'
    from: In Progress
    status: Done
    checked: {ac: [1, 2, 3, 4], dod: [1, 2, 3, 4, 5, 6, 7, 8]}
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
After someone adds a certificate to their LinkedIn profile, LinkedIn suggests a post with a generic picture. People publish it, and their post does not show the certificate. We cannot change that picture, and the certificate page offered only the profile action.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 The LinkedIn button on the certificate page opens two numbered steps: add to profile, then share a post.
- [x] #2 Step 1 shows in a picture and in words that people should skip the post that LinkedIn suggests.
- [x] #3 Step 2 opens a LinkedIn post for the public address of the certificate, so LinkedIn shows the certificate picture.
- [x] #4 After the profile form was opened, step 1 has a check mark and step 2 is the main action.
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
The popup reuses AccountEventDetailsDialog. The closest step pattern is AccountEventSimplifiedClaimingStep. It belongs to the credit claiming setup, places its content next to the number and has no finished state, so the two steps live in the new popup component. The picture in step 1 is our own drawing, because LinkedIn can change its window and its pictures.
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
The LinkedIn button on the certificate page opens two steps: add the certificate to the profile and skip the post that LinkedIn suggests, then share a post that shows the certificate. The browser test covers both links with an empty page in place of LinkedIn. Not tested on LinkedIn itself: the names of its "Skip" and "Next" buttons and the look of the shared post. The check mark on step 1 only means that the person opened LinkedIn, because LinkedIn does not report whether they saved the certificate.
<!-- SECTION:FINAL_SUMMARY:END -->
