---
id: TASK-532
title: Keep Auth0 return buttons readable after password changes and verification
status: Done
assignee:
  - '@codex'
created_date: '2026-12-12T11:47:58Z'
updated_date: '2026-12-12T12:20:41Z'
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
Both tenants retain their existing page templates because Auth0 returns HTTP 402 for the template API. Production forces dark text on return links. Test forces white on secondary submit actions. The editable template leaves action colors to the theme. The production environment uses AUTH0_BRANDING_PRIMARY_BUTTON_COLOR=#13a688 with #030213 labels. Test retains its prior theme. No identity or permission rules changed.

Lint, typecheck, 735 unit tests, 823 integration tests, 161 browser tests and git diff --check passed. Code hygiene reported no findings in the edited lines. The regression test exercises a locked template, applies the theme and prompt twice and checks that unrelated settings survive.

Test run 48971861992 and production release run 48973210801 both verified the updated reset success and error text. Sign-in, sign-up and password recovery were checked on the hosted pages at 375px and 720px. Reset confirmation, verification and consent controls were reproduced locally with the deployed stylesheet. Return-link contrast rose from 1.00 to 6.69 and stayed above 5.0 on hover. Checked keyboard focus and the preview down to 320px. No real password was changed.
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Released v1.39.1. The production theme keeps the return label readable and reset prompts use the configured sign-in URL even when the template is locked. The test tenant still needs its locked template cleared to restore Google and return labels. The production login page also reports an existing development-key warning. Provider credentials were unchanged.
<!-- SECTION:FINAL_SUMMARY:END -->
