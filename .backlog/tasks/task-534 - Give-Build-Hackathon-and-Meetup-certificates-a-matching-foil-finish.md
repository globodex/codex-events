---
id: TASK-534
title: Give Build, Hackathon and Meetup certificates a matching foil finish
status: Done
assignee:
  - '@codex'
created_date: '2026-12-13T10:32:42Z'
updated_date: '2026-12-13T10:50:29Z'
field_updated_at:
  status: '2026-12-13T10:50:29.481Z'
  assignee: '2026-12-13T10:32:51.202Z'
  content: '2026-12-13T10:50:28.848Z'
labels: []
dependencies: []
references:
  - app/components/public/events/EventCertificateCard.vue
  - server/domains/events/certificate-image.ts
  - server/domains/events/certificate-pdf.ts
  - shared/domains/events/certificate-design.ts
  - tests/integration/server/api/public-certificate-routes.test.ts
documentation:
  - docs/domain-model.md
modified_files:
  - app/components/public/events/EventCertificateCard.vue
  - shared/domains/events/certificate-design.ts
  - server/domains/events/certificate-image.ts
  - server/domains/events/certificate-pdf.ts
  - tests/integration/server/api/public-certificate-routes.test.ts
  - docs/domain-model.md
type: enhancement
ordinal: 257000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Participants share their certificates on the web, as images and in print. The current flat gradient and dotted corners lose impact in downloads and the print design shows the same gold for all three places.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 Each event type has a distinct, polished foil design that carries through its web card, 1200 by 630 image and landscape PDF.
- [x] #2 Names and event details stay legible at phone and desktop sizes and on exports, with the appropriate metal for each top-three finish.
- [x] #3 The card retains its tilt, celebration, reduced motion and plain variant. Download verification codes still resolve to the certificate page.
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
1. Inspect the existing certificate previews and preserve the current event colors, content and access rules.
2. Draw a foil finish and fine line patterns shared by the holographic card and both exports. Keep the name clear, add metallic highlights to awards and keep text and verification sharp on paper.
3. Review all three event designs in a browser and as actual downloads. Check phone layout, motion preferences, long text and QR scans, then run project checks and review the diff.
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
The three formats use the same event colors, engraved curves and placement metals. The web card keeps its existing pointer and celebration behavior. A real PNG render in the route test catches art hiding the participant name when the ID stays the same. The PDF uses vector paths and gradients and wraps verification text clear of the QR code.

Checked the web cards at widths from 320 to 1380 px, including long names and tracks. In Chromium and WebKit, verified that the foil follows the pointer, settles on exit and respects reduced motion. Also checked the plain card and celebration. Rendered five PNG and PDF pairs including all three placements. All ten QR codes decoded to their matching local preview URLs. The PDFs each fit on one landscape A4 page. Visual and scan checks were performed on these samples outside the automated suite.

The domain model now lists placement colors for all three formats. The API and permissions docs mention a single Build track, while the domain model and existing certificate data omit Build tracks. This design change preserves the current data, access rules, verification links and setup.
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Build uses blue facets, Hackathon uses purple and pink ribbons, and Meetup uses teal waves. The web cards and downloads share the foil artwork and make the participant name the focus. Lint, typecheck, 736 unit tests, 840 integration tests and 166 browser tests passed. Code hygiene found no issues on changed lines. The extra detail increased sample PNG sizes from about 0.5 MB to 0.8 MB. Sample PDFs stayed under 61 KiB.
<!-- SECTION:FINAL_SUMMARY:END -->

## Questions & answers

<!-- SECTION:QUESTIONS:BEGIN -->
### Q1

Asked 2026-12-13T10:32:51Z by @codex

> Which certificates and formats should receive the new finish?

Answered 2026-12-13T10:32:52Z by @alex

> Build, Hackathon, and Meetup, including the web cards, PNGs, and PDFs
<!-- SECTION:QUESTIONS:END -->
