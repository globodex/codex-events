---
id: TASK-540
title: Rebuild remote MCP for clients that save tool definitions
status: Done
assignee:
  - '@codex'
created_date: '2026-12-14T21:31:22Z'
updated_date: '2026-12-14T21:55:54Z'
field_updated_at:
  content: '2026-12-14T21:55:54.828Z'
  status: '2026-12-14T21:55:54.828Z'
labels: []
dependencies: []
documentation:
  - docs/mcp.md
modified_files:
  - .env.example
  - DEVELOPMENT.md
  - OPERATOR.md
  - README.md
  - agent-plugin/codex-events/plugin.json
  - agent-plugin/codex-events/skills/codex-events/SKILL.md
  - docs/api-surface.md
  - docs/mcp.md
  - docs/permissions-matrix.md
  - docs/tech-stack.md
  - docs/testing-strategy.md
  - server/application/operations/contracts.ts
  - server/auth/actor.ts
  - server/domains/accounts/auth-identities.ts
  - server/domains/mcp/authentication.ts
  - server/domains/mcp/macro-tools.ts
  - server/domains/mcp/oauth.ts
  - server/domains/mcp/server.ts
  - server/domains/mcp/tokens.ts
  - server/domains/mcp/tools.ts
  - server/http/cache-policy.ts
  - server/routes/mcp.post.ts
  - server/routes/mcp.ts
  - shared/http/mcp.ts
  - tests/bdd/steps/mcp-access.steps.ts
  - tests/integration/server/mcp/__snapshots__/mcp-protocol.test.ts.snap
  - tests/integration/server/mcp/mcp-protocol.test.ts
  - tests/unit/agent-plugin.test.ts
  - tests/unit/server/domains/mcp/macro-tools.test.ts
  - tests/unit/server/domains/mcp/tools.test.ts
  - tests/unit/server/http/cache-policy.test.ts
  - tests/unit/tools/auth0/auth0-bootstrap.test.ts
  - tools/auth0/auth0-bootstrap.ts
ordinal: 263000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
ChatGPT has saved tools that the service cannot run. Provide a stable remote contract across accounts, live access checks, clear authentication and a verified connection workflow.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 Remote tool descriptors stay identical across accounts and permissions while action discovery and execution enforce current access.
- [x] #2 OAuth and personal token connections support the complete structured operation inventory with safe errors, auditing and no-store responses.
- [x] #3 Integration and browser flows verify the contract and operator and client guidance covers setup and refresh.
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
1. Define the remote contract and operator trust boundary.
2. Implement discovery and execution with the shared operation registry.
3. Exercise saved definitions over HTTP, run repository checks and review changes.
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Verified 188 actions against the saved role inventories for participant, staff, judge, event admin, organizer, combined roles and platform admin. All seven sets match. The published tool definitions are identical across accounts. Alex authorized a production release and verification after the test deployment. ChatGPT workspace changes are outside that approval.
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Published interface defined by 14 stable tools, with permission-aware action discovery, separate write and destructive groups, one shared user and consent lookup and private responses. Auth0 setup disables both automatic registration modes and never deletes clients at capacity. Verified lint, types, 736 unit tests, 853 integration tests, 171 browser scenarios, the Cloudflare build, and the changed lines with codehygiene. Hosted ChatGPT authorization and workspace refresh require a separate check after deployment. Refresh saved tools and review permissions for each group.
<!-- SECTION:FINAL_SUMMARY:END -->
