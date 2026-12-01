---
id: TASK-529
title: Show every participant in the certificates tab
status: Done
assignee:
  - '@claude'
created_date: '2026-12-01T23:11:00Z'
updated_date: '2026-12-01T23:40:00Z'
labels: []
milestone: m-3
dependencies: []
type: bug
ordinal: 252000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
On 2026-12-01 Alex asked why the Certificates tab of Codex Community Build: Vienna shows so few certificates: 'we should have 200+'. The tab showed 'All 100', '93 checked in' and '7 not checked in'. The certificates page reads the 100 newest approved registrations (firstCertificatePageSize) and leaves out event staff afterwards, so it hides the older participants, counts only those 100, and enables the Send button only when one of them is ready. Production has 234 confirmed participants for the event (244 approved, 10 of them staff) and 207 of them are checked in. Each row also carries the whole registration record (2.3 KB per row in production, mostly registration answers), while the tab shows only attendance, certificate state and the name, emails and profile icon. On 2026-12-02 Alex said: 'ok now fix the certificates tab'.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 The Certificates tab lists every confirmed participant of the event, also past the first 100, and no event staff
- [x] #2 The attendance counts, the search and the Send button cover every confirmed participant
- [x] #3 A row of the certificates page carries only what the Certificates tab shows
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
Closest existing analog: the participants page, which keeps the full registration record and loads it in steps of 100 with server counts and search. The Certificates tab does not reuse it: it needs every confirmed participant at once for its attendance counts and its Send button, and it shows only attendance, certificate state, names, emails and the profile icon. Measured on production on 2026-12-02: the old page answered 228 KB for 100 rows (2,333 bytes per row; registration answers 72 KB, user 34 KB, registration details 16 KB); the fields the tab shows take 444 bytes per row. So the page now reads all confirmed participants in one query with only those fields, and leaves out event staff in that query instead of after the limit.

Released in v1.37.1 on 2026-12-02 and checked on the live site in Chrome for Codex Community Build: Vienna: All 234, Checked in 207, Not checked in 27, '207 of 234 checked in', 234 rows; one read of 117 KB (25 KB compressed) in 158 ms; the Send button is on with '1 ready to send' and '206 already sent'.
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
The Certificates tab lists every confirmed participant of the event.

What changed
- server/domains/events/account-event-certificates-page.ts reads all approved registrations of the event with active accounts in one query, newest registration first, and leaves out people with staff designation in the query. Before, it read the 100 newest approved registrations and removed staff afterwards.
- shared/domains/events/account-event-certificates-page.ts: a row holds only the fields of the tab (registration and user id, attendance fields, certificate fields, and the user's name, email, Luma email and profile icon revision). The pagination field is gone.
- AccountEventCertificatesPanel uses the new row type and no longer filters by status or staff itself.
- Operation output schemas regenerated. Docs: api-surface (the /certificates page), testing-strategy.

Validation
- bun run lint, bun run typecheck, bun run test:unit (732), bun run test:integration (819, with the new certificates page test: 101 confirmed participants, one staff member and one unconfirmed registration), bun run test:bdd (158 passed; the topology check still expected the removed pagination key, fixed, then the topology examples and the certificate scenarios passed: 27).
- Readability check on the changed TypeScript files.

Expected effect for the Vienna event: 234 rows instead of 100, about 100 KB instead of 228 KB.

Risks
- A very large event sends all its confirmed participants in one answer (about 0.4 KB each).

Follow ups
- None created.
<!-- SECTION:FINAL_SUMMARY:END -->
