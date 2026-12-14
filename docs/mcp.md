# Agent Tools

Codex Events supports two independent ways for agents to use platform
operations: page-scoped WebMCP site tools and the remote Model Context Protocol
(MCP) server.

## Page-Scoped WebMCP

WebMCP tools belong to the current browser page and use that page's live,
signed-in session. Browsers without WebMCP support keep the same interface and
behavior without registering tools.

Codex Events provides exactly two site tools:

- `get_event_details` is available on `/events/:slug`. It is read-only and
  returns the canonical `PublicEvent` object already loaded by that page. It
  does not load the shared account bootstrap solely for tool discovery.
- `create_event` is available on `/admin/events/builder/new` only after the
  shared account bootstrap confirms `canCreateEvent`. It is removed when the
  actor loses that capability or leaves the page. The tool creates one draft
  through the session-authenticated `POST /api/events` endpoint and returns the
  created event plus its Codex Events account-workspace URL. It does not
  navigate after creation.

The `create_event` input is a compact event-draft contract. It includes event
type, name, slug, description, location, registration window, optional agenda,
participant limit, automatic approval, and hackathon team size. Hackathons also
require a submission window; Meetup and Build events do not accept one. Values
not present in this contract use the existing event-form defaults. Luma
credentials, tracks, judging controls, application-field configuration, and
other advanced settings remain in the normal event configuration interface.

The browser schema narrows tool input, and the existing client event form
validation runs before submission. The REST endpoint still performs the
authoritative authorization, schedule, field, slug, and body validation for
every creation attempt.

## Remote MCP server

Connect to `POST /mcp` over stateless Streamable HTTP. Each request carries
one bearer credential. A client can save the tool definitions for a whole
workspace. Requests for a standalone GET stream return HTTP 405.
Every account receives the same definitions, even when the account
has no access to some actions. A saved definition grants no access.

### Discover and call an action

1. Call `discover_actions` with `{}` for the current account's action IDs
   grouped by execution tool. Pass a `domain` to narrow the list.
2. Call `discover_actions` with an exact `action` to get its `tool`,
   description, effect and JSON schema for `input`. Discovery is read-only.
3. Call that tool with both `action` and `input`. Use `{}` for an empty
   input. Include only the `params`, `query` and `body` fields in the
   action schema. Confirm consequential changes with the user before execution.

For example, to read the signed-in user's events, make these `tools/call`
requests in order. Each line shows the request's `params` object.

```jsonl
{"name":"discover_actions","arguments":{"domain":"participation"}}
{"name":"discover_actions","arguments":{"action":"get.account.events"}}
{"name":"participation_read","arguments":{"action":"get.account.events","input":{}}}
```

| Domain | Read | Create or change | Destructive changes |
| --- | --- | --- | --- |
| Events and schedules | `events_read` | `events_write` | `events_destructive` |
| Accounts, applications, teams, talks, submissions, credits and prizes | `participation_read` | `participation_write` | `participation_destructive` |
| Judging and outcomes | `judging_read` | `judging_write` | `judging_destructive` |
| Administration, settings, roles and audits | `administration_read` | `administration_write` | `administration_destructive` |

`events_preview` is a separate read-only tool for `post.events.builder.analyze`.
Organizers and platform admins can read `get.events.builder.catalog` through
`events_read`, analyze an unsaved agenda and create the event with
`post.events` through `events_write`. Analysis writes no draft. Only the
preview tool advertises the MCP Apps presentation resource. Its static HTML
contains no account data and loads no external assets. The structured result
includes the complete score, breakdown and recommendations.

### Access and safety

- `tools/list` contains 14 fixed tools. Names, descriptions, input schemas,
  safety annotations, OAuth declarations and presentation metadata are
  independent of ownership, roles, consent and the operation inventory.
  Clients refresh saved definitions when this contract changes. Adding an
  action to an existing group requires no metadata refresh. Workspace
  approval applies to the whole tool, including new actions in its group.
  Review the group and effect when adding an action.
- Discovery and execution each resolve the current user, required document
  acceptance and applicable roles. The directory uses broad capabilities.
  The shared executor checks the exact event, team, assignment, consent and
  lifecycle rules. A role on one event grants no access to another event.
- A missing action, an unavailable action and an action submitted to the
  wrong tool return `mcp_action_not_available` without revealing a schema.
  Discover again after permission changes. A client must never retry a write
  automatically when the outcome is uncertain.
- Each eligible operation has one route. Its declared domain and effect
  determine the tool. Reads are read-only and idempotent. Deletes,
  destructive updates and destructive actions require a destructive tool.
  Other writes use the domain's write tool. No write tool promises that
  repeating a call is safe.
- Tool errors carry `isError` and a sanitized code and message. Input errors
  include field paths. Unexpected failures return a generic internal error.
  All MCP responses use private, no-store cache controls.

### Authentication

Auth0 OAuth is the recommended connection method. Protected-resource
metadata at `/.well-known/oauth-protected-resource` identifies the canonical
`/mcp` resource, issuer and `mcp` scope. A 401 challenge links to this
metadata. A rejected bearer token adds `invalid_token` to the challenge.
If identity or signing keys cannot be checked because the service is
unavailable, HTTP 503 lets the client preserve its sign-in. Use
Authorization Code with Proof Key for Code Exchange (PKCE) and the exact
resource URL. Auth0 owns sign-in, user grants, offline refresh
and revocation. Codex Events never stores OAuth credentials.

The client uses the HTTPS URL of its Client ID Metadata Document (CIMD) as
its ID. On first use Auth0 fetches and validates the document, checks the
redirect URI and automatically registers the third-party client. The
separate Dynamic Client Registration (DCR) endpoint is disabled. The default
third-party grant lets the client request `mcp` access on behalf of a user.
The user must sign in and consent before the client can act for them.
Machine-only access is denied. Auth0 role-based access control is disabled
for this resource.

The server checks the Auth0 signature, issuer, expiration, resource audience,
subject and client identity. The subject must map to a platform account.
Strict third-party tokens can omit custom scopes. Tools declare OAuth with
no required permission scopes. Codex Events decides access in D1.

Clients that accept a manual bearer credential can use a named token from
account settings. Only the signed-in owner can create, list or revoke these
tokens via REST. The secret is shown once. D1 keeps a public identifier, a
display prefix and a one-way hash. Creation atomically enforces five active
tokens per user. Tokens expire after 30 days, cannot be renewed, and stop
working on revocation or account deletion. Last-use updates are coalesced.

Host and any Origin must pass deployment allowlists before authentication,
database access or rate limiting. Cookies are rejected. The envelope limit
is 120 requests per minute per manual token or OAuth user and client pair.
Operation-specific limits also apply. Every selected write attempt records
the actor, authentication method, safe token or client reference, tool,
action, outcome and time. Logs and audit metadata exclude credentials,
hashes, authorization codes, arguments and response data.

### Operation inventory

The eligibility manifest classifies every concrete API route. The generated
loader imports only included structured JSON operations. Each declares one
stable ID, domain, REST binding, description, capabilities, effect, Zod input
and output contracts, and executor. MCP validates the complete input, then
uses the same executor, request-scoped database, business rules, side
effects, domain auditing and response validation as REST. Clients cannot
supply an arbitrary HTTP path or method.

The inventory includes public discovery and signed-in operations for the
domains above, including the ten talk proposal actions. It excludes sign-in,
account creation, linking, email verification, account deletion, MCP token
management, public mutations, raw files, CSV imports, Luma integration
controls, webhooks, queues, recovery and email delivery controls.

Output schemas are generated from each executor's serialized result and
checked into the registry. Pagination follows the individual operation.
Audit metadata permits bounded JSON values. Whole payloads cannot use
unconstrained schemas. The [testing strategy](testing-strategy.md#mcp-validation)
covers the registry, transport and client verification.
