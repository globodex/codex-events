---
id: TASK-538
title: Publish reviewed platform documents and imprint
status: Done
assignee:
  - '@codex'
created_date: '2026-12-13T16:45:04Z'
updated_date: '2026-12-13T17:03:47Z'
field_updated_at:
  status: '2026-12-13T17:03:47.877Z'
  assignee: '2026-12-13T16:45:42.359Z'
  content: '2026-12-13T17:03:47.877Z'
labels: []
dependencies: []
ordinal: 261000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Update deployment-owned legal content for all event types, on-device photo matching, public certificates and account handling. Preserve historical event agreements.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 Publish finished text without editorial prompts or unsupported claims. Verify current versions and legal pages.
- [x] #2 Keep accepted versions and completed event agreements unchanged.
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
1. Match the production version history and imprint with the public pages.
2. Finish the approved documents using the platform’s current behavior. Keep the two event agreements and all prior versions intact.
3. Use the same legal settings and document creation functions as the application to generate an audited operator update. Verify concurrent change protection locally and preview the request.
4. Verify the registration release before publication, then compare the public pages, all previous versions, and the audit records.
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
The operator confirmed the review and requested keeping on-device search active. The notice describes comparison of other people in visible photos and how to ask for removal. Neither checkbox authorizes matching. The connector did not expose working legal operations. The signed-out admin page was left untouched. Production operator access is available through Cloudflare. A local rehearsal with the application schemas rejected a stale update and a repeat publication. The release handles confirmation before ordinary account access.

Verified v1.41.1 on production and tested the full policy reader at mobile and desktop widths with isolated identities. The operator update used the same application functions for two document inserts and an imprint update. It recorded three audit entries and preserved the support address. Public responses matched the intended document bodies. The anonymous session stayed signed out and protected responses were private and uncached. No real user session was used to accept a document. The policy bodies remain deployment-owned. This task introduced no code or configuration changes.
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Published Privacy Policy v5 and Platform Terms v4 and updated the production imprint. All three live pages match the approved text. Checksums confirmed every earlier platform version and both Vienna v2 agreements were unchanged. Existing users review the new documents on next access. The operator retains responsibility for the legal basis of face comparison and any exceptions to application retention limits. No personal records were modified.
<!-- SECTION:FINAL_SUMMARY:END -->
