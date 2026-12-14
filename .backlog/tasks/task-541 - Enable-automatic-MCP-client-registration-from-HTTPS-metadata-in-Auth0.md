---
id: TASK-541
title: Enable automatic MCP client registration from HTTPS metadata in Auth0
status: Done
assignee:
  - '@codex'
created_date: '2026-12-14T22:46:05Z'
updated_date: '2026-12-14T23:47:12Z'
field_updated_at:
  content: '2026-12-14T23:47:12.250Z'
  status: '2026-12-14T23:47:12.250Z'
labels: []
dependencies: []
modified_files:
  - .env.example
  - DEVELOPMENT.md
  - OPERATOR.md
  - README.md
  - docs/api-surface.md
  - docs/domain-model.md
  - docs/mcp.md
  - docs/tech-stack.md
  - docs/testing-strategy.md
  - tests/unit/tools/auth0/auth0-bootstrap.test.ts
  - tools/auth0/auth0-bootstrap.ts
  - .github/workflows/check-mcp-registration.yml
ordinal: 264000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Alex approved automatic Client ID Metadata Document registration. New MCP clients should reach sign-in without an operator importing their ID. User consent and current platform permissions still govern calls.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 Auth0 enables and verifies dynamic CIMD with DCR disabled in test and production.
- [x] #2 New clients can register on first use without a list. Existing registered clients keep their access and their metadata refresh path.
- [x] #3 Tests and documentation cover the two independent switches, account consent and the server permission boundary.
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
1. Confirm Auth0 settings, existing registrations and grant requirements.
2. Update the documented policy, bootstrap and tests.
3. Run validation, deploy and verify a previously unlisted client and an existing client.
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Before deployment, both test and production return HTTP 400 Unknown client for the shared Pi ID. The six administrator-managed IDs per tenant include native Codex and exclude Pi. This allows a first-use check without a manual import. A simulated Auth0 denial failed without enabling DCR.

Lint, type checking, 738 unit tests, 853 integration tests, 171 isolated browser tests and the Cloudflare build passed. Code Hygiene reported no findings in changed lines. Live checks stop at the sign-in form. Completing Auth0 consent and the code exchange needs an interactive account.

Test deployment 49419948622 and production v1.45.0 run 49422205862 verified both CIMD flags set and DCR disabled. The read-only workflow validated each public metadata document. Production Pi 1.10.0 selected its shared ID using default discovery. Auth0 reported registeredBy=client in run 49422477546. Native Codex and the existing connection-specific ChatGPT ID reached sign-in. No admin import was added for Pi. The test tenant returned Unknown client for Pi and the shared ChatGPT ID, and the shared ChatGPT ID also failed on production despite a valid preview. User login and consent remain interactive.
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Enabled and verified Auth0 automatic CIMD with traditional DCR off for both deployments. The list is optional for clients. Existing manual registrations keep their metadata refresh path. Production v1.45.0 demonstrated first-time registration with Pi and retained Codex and workspace-specific ChatGPT login. Server checks and user consent are unchanged. The shared ChatGPT ID still returns Unknown client in both tenants, and Pi does on test. Auth0 preview validates both documents. Use the registration check and Auth0 request IDs for provider investigation. No sign-in credentials were used.
<!-- SECTION:FINAL_SUMMARY:END -->
