---
id: TASK-532
title: Keep Auth0 return buttons readable after password changes and verification
status: In Progress
assignee:
  - '@codex'
created_date: '2026-12-12T11:47:58Z'
updated_date: '2026-12-12T11:58:50Z'
labels: []
dependencies: []
modified_files:
  - .env.example
  - .github/workflows/deploy-production.yml
  - .github/workflows/deploy-test.yml
  - OPERATOR.md
  - tools/auth0/auth0-bootstrap.ts
  - tests/unit/tools/auth0/auth0-bootstrap.test.ts
priority: high
type: bug
ordinal: 255000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
A participant saw an apparently blank button and an old sign-in URL on Auth0’s password change confirmation. The shared login template also styles verification, consent and sign-in actions.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 Return buttons on password reset and related Auth0 pages have readable labels, including primary buttons that do not submit a form.
- [x] #2 Consent actions and ordinary links retain readable text on their own backgrounds.
- [x] #3 A paid-only customization cannot prevent supported password reset prompts from using the configured sign-in URL.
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
1. Inspect the active login page styles, sign-in destinations and deployment results.
2. Fix the shared styles and isolate optional customization failures.
3. Check representative pages and run the project validation suites.
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Live sign-in HTML and deployment logs confirmed that both tenants keep older templates when Auth0 returns HTTP 402. Production forces dark text on return links. Test forces white on secondary submit actions. The editable template now leaves label colors to the theme. A per-environment primary button fill lets operators pair a lighter background with dark text without changing ordinary links. The reset prompt updates separately and keeps unrelated custom text. No identity or permission rules change.

Checked the anonymous sign-in, signup and password request pages on both hosts. Reproduced reset, verification and consent controls locally using the production stylesheet. The proposed #13a688 fill with #030213 labels raised return-link contrast from 1.00 to 6.69 and kept it above 5.0 on hover. Checked keyboard focus and the reset preview down to 320px. No real reset ticket, account change or email was used. The locked test template still overrides Google and return actions in the hosted test UI until Auth0 allows a template change.

All local checks passed. Lint, typecheck, 735 unit tests, 823 integration tests, 161 browser tests and git diff --check succeeded. Code hygiene reported no findings in the edited lines. The regression test exercises a 402 from Auth0, applies the theme and prompt twice and checks that unrelated settings survive. The old login URL still redirects to the current sign-in page.

For the production rollout set AUTH0_BRANDING_PRIMARY_BUTTON_COLOR to #13a688 in the production GitHub environment. Leave the test variable unset because its locked template forces white primary text. Confirm the button colors in the hosted login page and the reset prompt update in deployment logs. A real password change was outside the local checks.
<!-- SECTION:NOTES:END -->
