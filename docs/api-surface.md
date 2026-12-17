# API Surface

This document defines the canonical backend API surface for the Codex event platform.

It translates the canonical product model into stable backend domains, operations, shared API conventions, visibility rules, lifecycle guards, and testing expectations.

## Scope

- The backend API is the system-of-record interface for platform and event workflows.
- The API surface is organized by stable backend domains rather than by UI screens.
- Auth0 provides identity.
- Platform authorization is resolved from application data.
- Derived views such as the leaderboard, final score breakdown, and the no-submission team section remain computed from persisted data. Completed public outcome showcases are persisted as a generated cache after completion so repeated public reads do not rebuild the same aggregate.

## Shared Conventions

### Base Path

- The canonical API surface is exposed under `/api`.

### Authentication And Actor Resolution

- Authenticated API requests use the real Auth0-backed application session.
- The backend resolves the current platform actor from the authenticated Auth0 subject stored on the platform `User` record.
- Auth0 is not a source of product authorization.
- Product authorization comes from platform data such as `is_platform_admin`, `EventRoleAssignment`, `UserApplication`, `TeamMember`, and `PrizeRedemption`.
- A request without an authenticated session is rejected as unauthenticated unless the operation is explicitly public.

### Success Responses

- JSON responses return an object.
- Single-resource and action responses use a top-level `data` object.
- List responses use top-level `data` and `meta` objects.
- `meta` contains only pagination or filtering metadata required by the operation.
- Derived operational views are returned as computed data and are not treated as persisted canonical entities.
- Structured REST and MCP operations use deterministic operation-specific Zod output contracts from the shared registry. The selected route constructs and validates only its own operation contract; page-shaped routes validate their page result before constructing the envelope, and the shared executor validates the final operation output once. Output-validation failures identify response output rather than request input.

### Error Responses

- JSON error responses use:

```json
{
  "error": {
    "code": "string",
    "message": "string",
    "details": {}
  }
}
```

- `code` is stable and machine-readable.
- `message` is human-readable.
- `details` is optional and carries field-level or guard-specific information when needed.

### Filtering And Pagination

- Collection endpoints support explicit query parameters rather than hidden server defaults.
- Pagination uses `page` and `page_size`.
- Filter parameters use descriptive names tied to canonical fields or states.
- Ordering parameters are limited to documented sort keys for each collection.

### Exact-Version Document Acceptance

- Platform document acceptance references the exact accepted `PlatformDocument` version.
- Event application submission references the exact accepted `EventTermsDocument` version when the event has current `application_terms`.
- Prize redemption references the exact accepted `EventTermsDocument` version for `winner_terms`.
- Acceptance write operations reject outdated or mismatched document references.

### Lifecycle And Guard Enforcement

- State-changing operations must reject requests that violate documented lifecycle guards.
- The API does not silently coerce invalid transitions.
- System-driven transitions remain system behavior, even when the resulting state is visible through admin APIs.

### Testing Expectations

- Shared backend behavior requires unit and integration coverage.
- Actor-facing workflows require authenticated end-to-end coverage in addition to unit and integration coverage.
- End-to-end coverage uses the documented stable local personas and D1-owned authorization.
- API end-to-end tests do not use fake JWTs, bypass headers, or Auth0-role shortcuts.

## Request and Read Topology

- `GET /api/session` is the sole actor bootstrap contract. Its typed response contains the authenticated identity, platform account, current-consent state, event roles, and derived capabilities needed by route guards and feature components. The client shares one bootstrap result; feature-local session reads and query-only tab actor refreshes are not API patterns.
- `GET /api/account/admin-workspace` returns event summaries for the admin dashboard. Platform admins see all events, including hidden events. Other platform users see events where they hold the event-admin role. Each summary includes the event start time used on the dashboard.
- Authenticated API requests resolve the request actor once and reuse it through authorization and domain work. Login and account-link routes perform identity reconciliation; ordinary API reads resolve the already-reconciled identity from validated session claims and strong platform data only, without Auth0 `/userinfo`, access-token acquisition, Management API calls, or other external network work. Mutations always enforce canonical platform authorization and current consent, even when the client supplied bootstrap capabilities.
- Data-heavy account event tabs use a page-shaped read endpoint that returns the typed data required for the first render. The client makes one critical JSON request after bootstrap, and the server performs one authorization resolution and one logical D1 request session for that read. Domain-specific composition inside the endpoint is allowed; a generic graph endpoint is not.
- Account-event page reads use one named route for each page: `GET /api/account/events/:slug/entry`, `/prizes`, `/program`, `/board`, `/operations`, `/submissions`, `/judging`, `/settings`, `/participants`, `/workspace`, `/teams`, `/rosters`, `/gallery`, `/feedback`, and `/certificates`. Each route returns `apiData<T>` with a concrete child-owned page payload inside the small shared event/visibility envelope; client-selected includes, resource maps, and graph/query APIs are not part of the contract. A direct link to a non-entry tab adds `includeEventShell=true` to that selected route; the response then carries the full event shell and selected page together, while the server starts the page loader and shell concurrently. The `/participants` route always returns its bounded participant page contract, including for event admins; staff applications are filtered before the deterministic page limit, aggregate status counts use the same participant scope, and membership, submission, and withdrawal metadata is read with a fixed number of event-wide reads and returned for the listed registrations only. The client does not follow it with a second `/operations` read.
- The `/teams` page returns one directory page, filter counts, the caller’s own team ID and pending join requests, and details for the selected team. “Load more” uses `GET /api/events/:eventId/teams` to fetch the next set of directory rows and its pagination metadata.
- The `/participants` page returns the newest 100 registrations of the event. An optional `participantRows` query value from 100 to 1,000 makes it return that many of the newest registrations in one response; the client raises it by 100 for every "Load more" and never sends a second request for the same list. An optional `participantSearch` query value of at most 120 characters keeps only the registrations whose participant name, account email, Luma email, or user ID contains the text. The match ignores letter case and accents and reads every character of the text as a plain character; the client filters its loaded registrations with the same rule. A search result uses the same order, row shape, and staff filter as the list without a search, and it always holds at most the newest 100 matches, whatever `participantRows` is. `statusCounts`, `checkedInCount`, and `pagination.total` always describe the whole event in the same participant scope, with or without a search text. `checkedInCount` is the number of approved participants with effective attendance (admin override first, otherwise the recorded check-in). `pagination.pageSize` is the largest number of registrations that this response can hold: the requested `participantRows` for the list, and 100 for a search. `pagination.total` greater than `pagination.pageSize` means the event has more registrations than this response holds. The client sends the search text only in that case and filters the loaded registrations itself otherwise. Each registration row carries the participant's `registrationAnswers`, with or without a search text. The page also carries `challengeChoices`: for each published open track and challenge in display order, the number of confirmed participants of the whole event who chose it, and `withoutChoice` for the others; registrations of event staff are left out as in the list, and a choice of an entry that is no longer published counts as no choice. Each registration row carries its `selectedChallengeId`.
- `GET /api/account/events/:slug/participants/totals.csv` downloads aggregate Codex Events registration and attendance totals for event admins and platform admins only. It uses the entire participant roster, excluding current event staff and deleted accounts, regardless of tab filters and pagination. Registration-status rows count all registrations by status; breakdowns use approved registrations and show a separate count of those effectively checked in. Current form choices count each matching option once per participant; multiple-choice option counts can exceed the respondent count. A configured “none” option is distinct from a missing response. Free-text questions count responses without exporting values. The download contains no participant identities, individual responses, or Luma guest-list rows and is not cacheable.

- Account event page reads return 403 with `event_workspace_access_required` when the caller has no access to the event workspace. The participant-only `/workspace` page returns 403 with `approved_user_required` when the caller has workspace access but lacks an approved application. Hidden and draft events remain subject to event visibility rules.
- Overview and the optional event shell project tracks for the caller. Visible attendee tabs start with Overview, Prizes, Agenda, Call for talks, and Gallery in that order.
- The `/entry` page carries the event's `checkInFlowEnabled`. The overview shows a confirmed participant's next step around check-in from it and the caller's attendance, without another request. It also carries `challenges`: the published open tracks and challenges for a person who may read them (`canReadEventChallenges`), each with its `deck` of `slides` and `resources`, with `staffInstructions` only for staff, event admins, and platform admins, and nothing for everyone else. The caller's own choice is `participation.application.selectedChallengeId`. The `/entry` page also carries `participantCredits`: the ordinary credit offers that the Overview tab shows to the caller. It holds an offer that the caller already claimed, and, once the caller can claim, every offer with at least one uploaded value; it is empty for every other caller. The server decides this while it builds the page, so the Overview tab offers the claim action on every listed offer that the caller has not claimed and that still has a free value.
- The `/settings` page carries `credits`: every ordinary credit offer of the event with its counts and its uploaded values in upload order. Each value names the person who claimed it. The event builder manages the offers from this field.
- The admin event of the `/settings` page carries `lumaWebhookUrl`: the address of the event's Luma webhook route on this deployment. The event builder shows it for a saved Luma connection. The other account event pages send no webhook address.
- The `/settings` page carries `builder.programSessionCount`: the number of sessions in the rooms of the event. The event builder shows it on the tile of the rooms and sessions and loads the program itself only when the organizer opens that extra.
- The `/program` page carries `challenges`: the event's published challenges in display order for a caller who can read them, and an empty array for every other caller. The server decides this while it builds the page, and draft challenges are never part of this field. `tabVisibility.availableTabs` contains `program` when the event has an agenda or when that caller would receive at least one challenge; the direct-link event shell applies the same rule. The Agenda tab renders its challenge list from this field without another request, and no other page carries challenges. Each challenge carries `staff`: the staff members whose staff challenge it is, each with `id`, `fullName`, and `profileIconRevision` for the profile icon link.
- The `/rosters` page carries `staffInstructions`, the general instructions for the event team in Markdown, for staff, event admins and platform admins, and `null` for everyone else.
- The `/rosters` page carries, on each published staff member, `staffChallenge` with the `id`, `title`, `isOpenTrack`, and `displayOrder` of the published challenge or open track that the staff member supports. It is null for a staff member without one and for a caller who cannot read the challenges of the event. For an event admin the page also carries `staffChallengeOptions`: every challenge and open track of the event, drafts included; the array is empty for every other caller.
- The `/gallery` page carries one named photo list of the gallery, not the whole gallery. `view` names the list: the list that `galleryView` asks for when the gallery offers it to the caller, otherwise the list the gallery opens with, and `null` when the gallery offers the caller no list. `photos` holds the oldest photos of that list as the caller can view them, as many as `galleryRows` asks for (default `60`), and `viewCounts` counts every named list for the caller, so `viewCounts[view]` is the size of the whole list. The gallery offers the people who manage it every list of the event team once it holds a photo of the event team, opening with `event-team`. It offers everyone else `highlighted` when there are highlights and then `event-team`. It offers `participants` when participants added photos and to a caller who can add one. The page also carries `canAddParticipantPhotos`. That field is true for a caller who adds photos as a participant, and false for everyone else, including the people who manage the gallery: they upload photos of the event team. The page also carries `mustFinishCheckInFlowToAddPhotos`. That field is true for a confirmed participant who can add photos as soon as they finish the check-in flow, while the check-in flow is on and the event is not completed; the Gallery tab then points them to their next step. `tabVisibility.availableTabs` contains `gallery` for an approved participant when the gallery holds a photo they can view or when they can add participant photos; the direct-link event shell applies the same rule.
- The `/certificates` page returns `applications` and `staff`. Both lists contain `id`, `userId`, `certificateHiddenAt`, `certificateRevokedAt`, `certificateEmailQueuedAt`, `certificateEmailSentAt`, and `user` with `displayName`, `email`, `lumaEmail`, and `profileIconRevision`. Both exclude deleted accounts.
  - `applications` lists all confirmed participants except current staff, newest registration first. Each row uses the registration ID and includes `checkedInAt`, `checkInSource`, and `checkInOverrideStatus`.
  - `staff` lists current staff by display name only for a completed event that is visible to the public. Each row uses the assignment ID and includes `role` (`staff` or `mentor`) and `trackName` (the mentor's assigned name or null).
- The `/entry` page returns the caller's `staffCertificate` with `role`, `certificateHiddenAt`, and `certificateRevokedAt` under the same staff rules. Otherwise the value is null.
- The direct-link event shell keeps its independent D1 reads in one request wave: tracks, display-image options, gallery existence, published prize, published staff, and (for enabled Meetups) the retained talk proposal. Participant application and membership access is a parallel branch only when the shared page context does not already contain it. The shell reads no credit tables.
- The shared account-event page foundation owns the typed request boundary, request-scoped actor/event-authorization/database context, route naming, and final operation-registry/catalog reconciliation. Child route definitions supply their named page, concrete payload type, Zod output schema, and operation metadata; generated operation catalogs are regenerated after those concrete route definitions exist.
- D1 session bookmarks are carried only in the `X-D1-Bookmark` request and response header. They remain transport metadata and are not part of any domain payload contract. Every production HTTP request uses strong consistency through the request-scoped accessors; no generic consistency option or public-replica accessor is exposed. The HTTP boundary accepts genuine opaque bookmarks and rejects only the exact documented constraints `first-primary` and `first-unconstrained` before session construction. Mutations, actor, consent, permission, and read-after-write requests use primary or an incoming bookmark. Raw prepared statements and batches use the request session accessors, and HTTP handlers cannot inject database access through H3 context.
- Tab-owned requests carry cancellation signals. Leaving a tab cancels abandoned work, and heavy tab code is locally bundled and lazy. Runtime editor dependencies from `unpkg` are not supported.
- All API responses use the centralized fail-closed cache policy at the Nitro response boundary. `/api/session`, `/api/account/**`, `/api/admin/**`, `/api/events/**`, platform, prize-redemption, unknown generated-framework paths, and every other non-allowlisted actor or product API family emit `Cache-Control: private, no-store` and `Cloudflare-CDN-Cache-Control: private, no-store` on success and error responses. Only explicit public/versioned event and media paths may retain the public directives, and only when the response already carries both exact public headers for its path. The separate static-framework `/api/_nuxt_icon/*.json` allowlist preserves generated cache headers for bundled static icon definitions; it is not a public product API contract.
- Only the internal public-cache entrypoint can serve shared responses in a deployment. The gateway and local Wrangler configuration keep Workers Cache disabled. Cloudflare zone Cache Rules must bypass `/api/**` or respect these origin directives; a protected response must never be placed in a shared cache under a key that ignores Cookie. The operator smoke test is opt-in and read-only because local integration cannot reproduce an edge HIT that bypasses Nitro.
- Newly issued public event HTML, JSON, and versioned event, platform-default, or gallery media responses have explicit `Cache-Control: public, max-age=30, stale-if-error=0` browser freshness. Their Cloudflare edge directive is `Cloudflare-CDN-Cache-Control: public, max-age=30, stale-while-revalidate=86400, stale-if-error=0`, except gallery photos, which use `Cloudflare-CDN-Cache-Control: public, max-age=30, stale-if-error=0`. They do not use `s-maxage`, immutable freshness, or stale-on-error behavior.
- The managed public-media scope is event background and banner images, the platform default event background, and public event-gallery photos. Public gallery `preview` and `original` URLs select the two stored variants of a photo and must state the exact variant; `original` is the 2400px full display picture, not the uploaded original. Explicit gallery downloads (`download=1`) return the uploaded original as an attachment, enforce the same gallery access and revision checks, bypass the public cache entrypoint, and use `private, no-store` for browser and CDN caches. Other private or mutable originals, generated certificate PNGs, and winner or published-project profile icons remain authorization-gated and are not covered by the public managed-media cache contract.
- Public managed-media URLs contain the exact current event or platform resource revision and variant. Routes validate visibility, revision, and the current object pointer before R2 or Images access; invalid or stale versions return not found. Pointer changes atomically record a fixed-kind cleanup intent in the D1 outbox; scheduled dispatch waits at least 30 seconds before publishing it, HTTP mutations do not wait for delivery, and cleanup failures leave private bytes only. Public cache keys include the request path, query, and content-negotiation dimensions.
- A cache hit or stale copy can bypass the Worker, so D1 checks apply only on a miss or refresh. Cache API deletion is not a global purge and the runtime has no global purge credential. A removed gallery photo therefore stops being served within 30 seconds, while a hidden event or a replaced or removed event image can be served from an expired edge copy for up to one day.

## Domain Map

The canonical backend domains are:

- `session`
- `legal`
- `platform-legal-settings`
- `platform-settings`
- `luma-webhooks`
- `platform-documents`
- `account`
- `platform-admins`
- `events`
- `event-roles`
- `event-terms`
- `feedback`
- `applications`
- `teams`
- `team-join-requests`
- `submissions`
- `judging`
- `shortlist`
- `final-deliberation`
- `winners`
- `prize-redemption`
- `audit`

## Legal

Purpose:
- Support public legal-notice contact from the platform imprint page.

Operations:

| Operation | Method And Path | Actor | Guards And Notes |
| --- | --- | --- | --- |
| Submit imprint contact request | `POST /api/public/imprint-contact` | public or authenticated user | Accepts a public support or legal-contact message with name, email, and message text. Sends the message to the platform support inbox through the configured transactional email provider. This route is for legal or support contact only and is not a substitute for authenticated account workflows. |

Testing:
- Unit: contact-form validation and delivery-result handling.
- Integration: public request handling and provider-configuration failure behavior.

## Platform Legal Settings

Purpose:
- Expose deployment-owned imprint content and the support inbox used by the public imprint contact form.

Operations:

| Operation | Method And Path | Actor | Guards And Notes |
| --- | --- | --- | --- |
| Get current platform legal settings | `GET /api/platform-legal-settings/current` | public or authenticated user | Returns the current deployment-owned support email and imprint content, or `null` when setup is incomplete. Missing settings never fall back to repository-owned operator details. |
| Update current platform legal settings | `PATCH /api/platform-legal-settings/current` | platform admin | Upserts the singleton legal settings record. Updating these settings does not create a new platform-document version and does not force renewed user consent. A platform admin can use this route during first-run setup before current platform documents exist or have been accepted. |

Testing:
- Unit: settings validation and contact-recipient resolution.
- Integration: public read behavior, platform-admin-only writes, audit logging, and missing-settings contact behavior.

## Platform Settings

Purpose:
- Expose deployment-wide presentation defaults used by event read and image delivery workflows.

Operations:

| Operation | Method And Path | Actor | Guards And Notes |
| --- | --- | --- | --- |
| Get current platform settings | `GET /api/platform-settings/current` | public or authenticated user | Returns the current default event background image URL, or `null` when platform settings are not configured. |
| Upload default event background image | `POST /api/platform-settings/event-default-background-image` | platform admin | Accepts one managed JPEG or PNG multipart upload, stores the object in the existing event images bucket, updates `defaultEventBackgroundImageUrl`, enforces the authenticated upload rate limiter, and writes an audit row. |
| Remove default event background image | `DELETE /api/platform-settings/event-default-background-image` | platform admin | Clears `defaultEventBackgroundImageUrl`, writes an audit row, and records the previous immutable object in the managed-media outbox in the same D1 mutation. |
| Get public default event background image | `GET /api/public/platform/event-default-background-image` | public or authenticated user | Returns a bounded transformed variant of the configured platform default event background image only when `variant=background` and `v` equals the current `default_event_background_image_revision`. Invalid or stale versions, missing configuration, and missing managed objects return `404`; the stored original is never returned. |

Testing:
- Unit: settings serialization, upsert behavior, object-key helpers, and frontend platform settings composables.
- Integration: public read behavior, platform-admin-only upload/removal, image validation, upload rate limiting, audit logging, public byte delivery, and missing-default behavior.

## Luma Webhooks

Purpose:
- Accept signed Luma guest registrations and guest updates used for event attendance, cancellation sync, and the private Luma guest list.

Operations:

| Operation | Method And Path | Actor | Guards And Notes |
| --- | --- | --- | --- |
| Receive Luma guest updates | `POST /api/public/events/:eventId/luma/webhooks` | public integration | Verifies the signed Luma webhook request against the event's stored webhook signing secret. The event webhook subscribes to `guest.registered` and `guest.updated`. The payload Luma event API ID must match the event's Luma event API ID. For simplified claiming, a signed check-in adds eligible attendee email without requiring a platform account or application; cancellation updates are acknowledged without mutation. For ordinary events, `guest.updated` check-in and cancellation updates are processed and the participant is resolved by `lumaEmail`. Approved applications are marked attended exactly once when Luma records a check-in; an application that already has a check-in from any source keeps it. Submitted or approved applications are withdrawn through the same admin-managed withdrawal behavior when Luma marks the guest as not going. For events that use the Luma guest list, every `guest.registered` and `guest.updated` delivery with an approval status first adds or updates that guest in the private list, then brings the matching application in line: an approved guest approves a `submitted` application with the standard approval email, and a declined guest withdraws a `submitted` or `approved` application; the first scan stays on the private guest record until it can check in a matching approved registration. The guest must also be approved. A scan can be applied only once. Valid signed deliveries for the wrong Luma event, unknown participants, terminal application states, blocked withdrawals, duplicate check-ins, unrelated guest updates, and `guest.registered` deliveries for events without the Luma guest list return HTTP `200` with no application mutation. Invalid signatures are rejected. |

Testing:
- Unit: signature verification, replay-window enforcement, and payload extraction.
- Integration: valid signed attendance sync, valid signed cancellation sync, duplicate delivery idempotency, invalid signatures, unknown events, unmatched participants, sticky attendance behavior, and guest-list registration, approval, and decline deliveries.

## Session

Purpose:
- Expose the authenticated actor context needed by the application.

Operations:

| Operation | Method And Path | Actor | Guards And Notes |
| --- | --- | --- | --- |
| Get current session actor | `GET /api/session` | authenticated user | Returns the typed shared account bootstrap: platform identity, effective platform-admin and event-organizer status, current-consent state, event roles, and derived capabilities needed for authorization-aware clients and routing. This is the sole client source for actor, session, and capability data. |

Testing:
- Unit: actor resolution and permission derivation rules.
- Integration: session-required behavior and response shape.
- End-to-end: authenticated persona session reads.

## Platform Documents

Purpose:
- Expose platform-wide registration documents and exact-version acceptance records.

Operations:

| Operation | Method And Path | Actor | Guards And Notes |
| --- | --- | --- | --- |
| List current platform documents | `GET /api/platform-documents/current` | public or authenticated user | Returns the current `privacy_policy` and `platform_terms` versions used for platform registration and account flows. |
| List platform document versions for a type | `GET /api/platform-documents/:documentType/versions` | authenticated user | Returns available published versions for the document type. |
| Publish platform document version | `POST /api/platform-documents/:documentType/versions` | platform admin | Creates the next append-only version for `privacy_policy` or `platform_terms`. Existing versions remain unchanged for exact-version acceptance history. A platform admin can use this route during first-run setup before current platform documents exist or have been accepted. |
| Record platform document acceptance | `POST /api/platform-document-acceptances` | authenticated user with a platform account | Requires the exact `PlatformDocument` version being accepted. Rejects unknown or unpublished versions. Used when an existing platform account must accept the current platform documents before normal workspace access resumes. |

Testing:
- Unit: exact-version acceptance rules and missing-required-document behavior.
- Integration: document lookup, platform-admin publishing, authorization, and acceptance persistence.
- End-to-end: persona acceptance flows that use the real authenticated session.

## Account

Purpose:
- Support platform-account lifecycle operations that are not event-specific.

Operations:

| Operation | Method And Path | Actor | Guards And Notes |
| --- | --- | --- | --- |
| Check registration email confirmation | `GET /api/account/email-verification` | authenticated Auth0 user without a platform account | Returns `{ verified, originalMethod? }` for the signed-in email. When the session lacks a verified email claim, the route checks the Auth0 user by session subject and requires the same email address. Registration checks on entry and rechecks an unconfirmed email when the participant returns. |
| Resend registration confirmation email | `POST /api/account/email-verification` | authenticated Auth0 user without a platform account | Sends a confirmation email for the current signed-in address when Auth0 reports it is unverified. An already verified address returns `409 identity_email_already_verified`. |
| Create platform account after terms acceptance | `POST /api/account/registration` | authenticated Auth0 user without a platform account | Requires Auth0 verification for the signed-in email. When the session lacks a verified email claim, the route verifies the same subject and email with Auth0 before any registration writes. Creates the platform `User` record, allows canonical `firstName` and `familyName` to remain blank until later profile completion, and records acceptance of the current required platform documents. The frontend-owned completion route is `/account/register`. If no current platform documents exist yet, the configured first platform admin can create the initial setup account without document acceptance only when no active platform admin exists. That account can publish legal settings and platform documents from platform settings, but regular account and event workflows still require current platform-document acceptance. If an unlinked same-email identity reaches this route, the route rejects the request before platform-document acceptance is recorded. |
| Update own platform account profile | `PATCH /api/account` | authenticated user with a platform account and current platform-document acceptance | Updates canonical `firstName` and `familyName` plus optional profile fields such as `company`, `bio`, X, LinkedIn, and GitHub profile links, an optional ChatGPT email, an optional OpenAI org ID, and an optional Luma email. A changed `lumaEmail` is refused with `409 luma_email_already_used` when another active application holds it in an event that is linked to Luma and in which the caller has an active application. |
| Get profile icon | `GET /api/account/profile-icon` | authenticated user with a platform account and current platform-document acceptance | Returns the uploaded profile icon object for the caller. When `user` and `event` query parameters are provided, this route can also return the uploaded profile icon for another user who is visible to the caller through event-scoped participant visibility or the published judge or staff rosters for that event. |
| Upload or replace own profile icon | `POST /api/account/profile-icon` | authenticated user with a platform account and current platform-document acceptance | Accepts multipart upload for a single profile icon image and replaces any prior icon object, recording the prior object in the managed-media outbox in the same D1 mutation. |
| Remove own profile icon | `DELETE /api/account/profile-icon` | authenticated user with a platform account and current platform-document acceptance | Deletes the caller's uploaded profile icon, clears profile-icon metadata on the platform user record, and records the prior object in the managed-media outbox in the same D1 mutation. |
| Delete own account | `DELETE /api/account` | authenticated user | Performs GDPR-compliant account deletion handling and writes the required audit trail. Removes the registration details and the registration answers of every application of the user; the application records and the photos that the user added to event galleries stay. |

Testing:
- Unit: registration acceptance-version rules, profile normalization, profile-icon upload guards, and deletion guard semantics.
- Integration: registration persistence, current-consent gating, profile updates, profile-icon object flows, document-acceptance linkage, deletion effects, and audit creation.
- End-to-end: authenticated account-registration completion, profile management including profile icon updates, and account deletion flows.

Operational notes:
- `GET /auth/login` opens the sign-in form with its local destination. The same-origin form posts to `/auth/login`. The server starts Universal Login with the selected configured connection and uses the submitted email as the login hint for an email code. Only Auth0 receives the code.
- Before consent, `GET /api/account/email-verification` can return `originalMethod` (an email code, your password, Google or GitHub) only for a verified identity matching one active account under another supported method. Registration rechecks the match before writing. `POST /auth/link/start` rechecks the signed-in identity and selects the original connection on the server. With `intent=sign-in` it starts a fresh ordinary login with that connection, without linking. With `intent=link` it starts proof of both identities. Both paths preserve the local return destination.
- The isolated Auth0 callback (`/auth/link/callback`, then `/auth/link/complete`) verifies a fresh sign-in for each exact subject. Each ID token must contain the confirmed address, the requested connection, the current proof transaction ID and an authentication time within that step. For Google, this verifies a new exchange with the selected Google identity. Google controls whether that exchange prompts for credentials. The main app session stays bound to the initiating subject. The post-login Action uses `/auth/link/login` to obtain the signed, transaction-bound approval and links the second identity to the original Auth0 profile. Only a successful Action receipt authorizes recording the alias against the same active platform account. A temporary platform write failure can retry the same receipt. If the provider has already linked both methods and the callback was lost, a fresh sign-in to the original subject resumes the event. Ordinary API reads resolve the recorded identities.

## Platform Admins

Purpose:
- Support platform-admin roster reads and platform-admin promotion from the authenticated account workspace.

Operations:

| Operation | Method And Path | Actor | Guards And Notes |
| --- | --- | --- | --- |
| List current platform admins | `GET /api/platform-admins` | platform admin | Returns active platform users with `isPlatformAdmin = true`. |
| List platform-admin candidates | `GET /api/platform-admins/candidates` | platform admin | Returns active users for roster search with pagination and fuzzy search over display name, email, and user ID. |
| Grant platform admin access | `PUT /api/platform-admins/:userId` | platform admin | Grants platform-admin access to the target active user. Promotion also normalizes explicit `event_admin` assignment coverage across every existing event and writes an audit record. |
| Remove platform admin access | `DELETE /api/platform-admins/:userId` | platform admin | Removes platform-admin access from the target active user and writes an audit record when access is revoked. Existing event role assignments remain unchanged. |

Testing:
- Unit: platform-admin grant and removal invariants and candidate ordering or filtering rules.
- Integration: role enforcement, active-user filtering, promotion and removal persistence, assignment normalization, preserved event role assignments on removal, and audit creation.
- End-to-end: authenticated platform-admin management flows.

## Event Organizers

Purpose:
- Support event-organizer roster reads and event-organizer grants from the authenticated account workspace.
- Event-organizer access is an event-creation permission only. Event organizers manage only events they create or events where they are explicitly assigned `event_admin`.

Operations:

| Operation | Method And Path | Actor | Guards And Notes |
| --- | --- | --- | --- |
| List current event organizers | `GET /api/event-organizers` | platform admin | Returns active platform users with `isEventOrganizer = true`. |
| List event-organizer candidates | `GET /api/event-organizers/candidates` | platform admin | Returns active users for roster search with pagination and fuzzy search over display name, email, and user ID. |
| Grant event organizer access | `PUT /api/event-organizers/:userId` | platform admin | Grants event-organizer access to the target active user and writes an audit record. |
| Remove event organizer access | `DELETE /api/event-organizers/:userId` | platform admin | Removes event-organizer access from the target active user and writes an audit record when access is revoked. |

Testing:
- Unit: event-organizer grant and removal invariants and candidate ordering or filtering rules.
- Integration: role enforcement, active-user filtering, grant and removal persistence, and audit creation.

## Events

Purpose:
- Expose public event discovery reads, caller-visible event reads, and admin lifecycle/configuration operations.
- Support three event types: `hackathon`, `meetup`, and `build`.
- Hackathon events expose competition workflows. Meetup and Build events are registration-focused and reject competition-only routes and actions. Meetups can optionally expose a private Call for talks.

Operations:

| Operation | Method And Path | Actor | Guards And Notes |
| --- | --- | --- | --- |
| Browse public events | `GET /api/public/discovery` | public or authenticated user | Returns up to four event cards for the selected active or past tab, counts for both tabs, and the next page number. Hidden events are excluded. |
| List public events | `GET /api/public/events` | public or authenticated user | Returns the canonical public-visible event set regardless of caller privileges, with pagination and discovery filters. Hidden events are excluded. |
| Get public event detail | `GET /api/public/events/:slug` | public or authenticated user | Resolves by exact event slug and returns canonical public-safe event fields, including `eventType`, structured `agendaItems`, `publicSessions`, Meetup Call for talks configuration, configured Hackathon `tracks` with name, short description, and display order, plus current terms references. `hasPublicGallery` is true when the public photo list has at least one photo. `hasPrizeTab` is true for a Hackathon with prizes and for every completed Hackathon. `tracks=full` additionally includes participant-facing full track descriptions and resource links for public sharing. `publicSessions` holds the `agendaItemId` of the program's block and the sessions that the organizer made public in the order of their start, each with `id`, `title`, and `startsAt`; it is `null` when the event has no public session. Public payloads never expose proposal content or decisions, staff instructions, track IDs, resource IDs, session rooms, session details, the second version of a session, floor plans, or restricted workspace-only metadata such as the street `address`, `discordServerUrl`, and `slidesUrl`. Hidden events respond not found. |
| List public evaluation criteria | `GET /api/public/events/:slug/evaluation-criteria` | public or authenticated user | Returns the public evaluation criteria for the exact public Hackathon slug. Rejected for Meetup and Build events. |
| List public prizes | `GET /api/public/events/:slug/prizes` | public or authenticated user | Returns the public prize definitions for the exact public Hackathon slug. Rejected for Meetup and Build events. |
| List public winners | `GET /api/public/events/:slug/winners` | public or authenticated user after completion | Returns the completed winners showcase for the exact public Hackathon slug, including prize, project, and published team-member details for each winning project. Rejected for Meetup and Build events. |
| Get public winner team-member profile icon | `GET /api/public/events/:slug/winners/:userId/profile-icon` | public or authenticated user after completion | Returns the uploaded profile icon bytes for a published winner team member in the completed winners showcase. Rejected for Meetup and Build events. |
| List public published projects | `GET /api/public/events/:slug/published-projects` | public or authenticated user after completion | Returns the separate completed published-projects section for the exact public Hackathon slug, including only opted-in non-winning locked projects plus published team-member details. Rejected for Meetup and Build events. |
| Get public published-project team-member profile icon | `GET /api/public/events/:slug/published-projects/:userId/profile-icon` | public or authenticated user after completion | Returns the uploaded profile icon bytes for a published team member in the completed published-projects section. Rejected for Meetup and Build events. |
| Get public background image | `GET /api/public/events/:slug/images/background` | public or authenticated user | Returns the bounded `background` transform only when `variant=background` and `v` equals the current `background_image_revision`. Invalid or stale versions, hidden or non-public events, missing configuration, and missing managed objects return `404`; the stored original is never returned. |
| Get public banner image | `GET /api/public/events/:slug/images/banner` | public or authenticated user | Returns the bounded `banner` transform only when `variant=banner` and `v` equals the current `banner_image_revision`. Invalid or stale versions, hidden or non-public events, missing configuration, and missing managed objects return `404`; the stored original is never returned. |
| Get public event certificate | `GET /api/public/events/:slug/participants/:userId/certificate` | public or authenticated user | Returns a certificate for a visible event and active account. The `role` is `participant`, `staff`, or `mentor`. Current staff take priority and qualify at completion. Mentors have an assigned track, published open track, or published challenge in `trackName`. Participants need approval and effective attendance. Only a Hackathon participant can have a submission track and, after completion, a team, project, placement, and prizes. The response includes the recipient name, event identity, type, date, location, certificate ID, and background image. Hidden, revoked, and unavailable certificates return 404. |
| Get public event certificate image | `GET /api/public/events/:slug/participants/:userId/certificate.png` | public or authenticated user | Renders the shareable 1200x630 certificate image used for social link previews with an event-type-specific design. Supports `download=1` to respond as an attachment. Follows the same availability rules as the certificate read. |
| Download event certificate PDF | `GET /api/public/events/:slug/participants/:userId/certificate.pdf` | public or authenticated user | Renders the print-oriented certificate PDF as an attachment, including the public verification link and a QR code that resolves to the live certificate page. Follows the same availability rules as the certificate read. |
| Preview an event certificate | `GET /api/public/events/:slug/participants/preview/certificate` (and `.png` / `.pdf`) | public or authenticated user | Renders sample data for a publicly visible event. The optional `role` is `participant` (default), `staff`, or `mentor`. All roles accept `name` and `type`. A mentor preview uses `track` for the assignment. Only a participant preview accepts competition results from `rank`, `team`, `project`, and `prizes` and can show a submission `track`. Previews read no applications or staff assignments, are never cached, and carry a sample notice on the page, which is excluded from search indexing. |
| List caller-visible events | `GET /api/events` | public or authenticated user | Returns events visible to the caller. Authenticated admins can see draft events they are allowed to manage here, and staff-visible internal events are included when the caller has staff access to them. Hidden events are excluded unless the caller is an event admin for that event or a platform admin. |
| List own event participation | `GET /api/events/participation` | authenticated user with a platform account | Returns the caller's current and past participation records across applications, team memberships, and submissions. Hidden events are excluded. For events in `pitch`, `pitch_review`, `final_deliberation`, `winners_announced`, or `completed`, the response also includes a self-scoped team outcome summary, including shortlist status and, after completion, awarded prizes plus final rank `X/Y`. |
| Get caller-visible event detail | `GET /api/events/:eventId` | public or authenticated user | Returns canonical event fields, including `eventType`, structured `agendaItems`, configured Hackathon or Build `tracks` with short descriptions, full descriptions, resources, and current terms references for an event visible to the caller. Staff instructions are returned only to platform admins, event admins, whole-event staff, and staff assigned to the matching track. The street `address`, optional `discordServerUrl`, and optional `slidesUrl` are returned only to approved participants and to judges, staff, event admins, and platform admins. Staff-visible internal events are included when the caller has staff access to that event. Hidden events respond not found unless the caller is an event admin for that event or a platform admin. |
| Get caller-visible event detail by slug | `GET /api/events/slug/:slug` | authenticated platform user | Returns the caller-visible event detail used by registration entry flows. It includes `registrationQuestions`, the ordered registration questions that the registration form shows. For an enabled Meetup Call for talks, it includes the private ordered question definitions and current question-set revision so an unregistered authenticated user can complete the combined registration and proposal form. |
| Get event agenda page | `GET /api/account/events/:slug/program` | any actor who can open the event workspace | Returns the account event `page` response for the Agenda tab. `page.program` holds the enclosing agenda block, timed tracks, the rooms of other agenda blocks (`agendaItemRooms`), floor plans, and the workshops (`workshops`: for each session with staff, its `sessionId`, the `staff` on the staff roster with `fullName` and `profileIconRevision`, and its `deck` with the ordered `slides`, the ordered `resources`, and `canEdit` for an event admin or the workshop's own staff) for a confirmed participant, event staff, event admin, or platform admin. It is `null` for other actors and for an event without a program. `page.publicSessions` holds the public sessions in the shape of the public event detail for an actor who does not get `page.program`, and `null` for an actor who gets it. REST and MCP accept the optional `includeEventShell` query flag. A true value includes the event shell in the same response. Check-in is optional for this read. A session that has a second title and room for checked-in participants is returned in one version: the second one, without details, to a participant with effective attendance, and the first one to every other actor. The response never contains `afterCheckIn`. `page.challenges` holds the published challenges that the caller can read, also when `page.program` is `null`, each with its `staff` and its `deck`, where `canEdit` is true for an event admin and for the staff member who supports that challenge. `page.waitingForCheckIn` is `true` for a confirmed participant of an event with the check-in flow who has no effective attendance yet, until the event is `completed`; the Agenda tab then reads the page again every 6 to 8 seconds until it is `false`. |
| Save a workshop page | `PUT /api/events/:eventId/workshops/:sessionId` | event admin, platform admin, or a staff member of that session | Replaces the deck of the workshop of a session with staff: the ordered `slides` (up to 30, each with an `id` and Markdown `markdown` of up to 20,000 characters) and the ordered `resources` (up to 30). Each resource has an `id`, a `kind` of `material` or `link`, a `title`, and either a `url` that starts with `https://` or an uploaded `file` with `id` and `name`. Every slide and resource `id` is unique in the deck. Removing an item removes its uploaded PDF. A session without staff answers `workshop_not_found`. Audit action `event.deck_updated`. |
| Upload a workshop PDF | `POST /api/events/:eventId/workshops/:sessionId/files` | event admin, platform admin, or a staff member of that session | Stores the multipart `file`, a PDF of up to 20 MB, privately and returns its `id` and `name`. The PDF opens once the deck is saved with an item that names it. Audit action `event.deck_file_uploaded`. |
| Open a workshop PDF | `GET /api/events/:eventId/workshops/:sessionId/files/:fileId` | confirmed participant, event staff, event admin, or platform admin | Streams the PDF inline with `private, no-store` while an item of the deck names it; otherwise not found. |
| Save a challenge page | `PUT /api/events/:eventId/challenges/:challengeId` | event admin, platform admin, or the staff member who supports that challenge | Replaces the deck of the challenge, with the same `slides` and `resources` as a workshop page. A challenge that the event does not have answers `challenge_not_found`. Audit action `event.deck_updated`. |
| Upload a challenge PDF | `POST /api/events/:eventId/challenges/:challengeId/files` | event admin, platform admin, or the staff member who supports that challenge | Stores a PDF like a workshop PDF. Audit action `event.deck_file_uploaded`. |
| Open a challenge PDF | `GET /api/events/:eventId/challenges/:challengeId/files/:fileId` | a person who can read the published challenge | Streams the PDF inline with `private, no-store` while an item of the deck names it; otherwise, and for a person who cannot read the challenge, not found. |
| Manage the event program | `GET`, `PUT`, `DELETE /api/events/:eventId/program` | event admin or platform admin | Reads, replaces, or removes the program. The public agenda block needs an end time and must contain every session. A session can carry `afterCheckIn` with a second title and an optional second room for checked-in participants, and `isPublic` to appear on the public event page. `agendaItemRooms` names the room of other public agenda blocks, for example the check-in, with one room for each block. Replacing or removing the program rotates `public_content_revision`. Every room a session names must exist on a floor plan of the event, and so must every room in `agendaItemRooms`. |
| Manage floor plans | `POST /api/events/:eventId/floor-plans`, `PUT /api/events/:eventId/floor-plans/:floorPlanId`, `POST /api/events/:eventId/floor-plans/:floorPlanId/image` | event admin or platform admin | Uploads or replaces a PNG or JPEG whose first bytes name its size, or updates the floor name, room rectangles with their rotation, room routes, the optional `number` of a room, and the optional `challengeId` that names the challenge in a room. A room in use cannot be removed. Each floor plan carries `imageWidth` and `imageHeight` of its image, so the map has its final shape before the image loads. |
| Get floor plan image | `GET /api/events/:eventId/floor-plans/:floorPlanId/image?v=<revision>` | confirmed participant, event admin, or platform admin | Streams the private full image for the current revision. |
| Create event | `POST /api/events` | event organizer or platform admin | Creates a `draft` event with `eventType`, canonical common configuration, structured `agendaItems`, optional event links such as `lumaEventUrl`, restricted `discordServerUrl`, and restricted `slidesUrl`, optional event Luma API ID and API key, location fields (`city`, `country`, and `address`; blank values are accepted, e.g. for online events), participant limit, `inPersonEvent`, application field visibility and requirement flags, and optional auto-approval. Meetup creation also accepts `talkProposalsEnabled`, `talkProposalOpensAt`, and `talkProposalClosesAt`; enabled calls require both timestamps with open before close, while disabled Meetups and non-Meetups require false and null timestamps. First name and family name are always visible and required. Supported optional application fields are X, LinkedIn, GitHub, ChatGPT email, OpenAI org ID, `why this event`, proof-of-execution links, participation mode, and AI Knowledge. Luma email is visible and required when Luma Sync is enabled. Hackathon and Build creation accept ordered `tracks` with short descriptions, optional full descriptions, optional staff instructions, and optional resource links. Hackathon creation also accepts submission schedule, team size, judging configuration, and submission-requirement toggles. Creation accepts optional `credits`, each containing `name`, `description`, `redirectOnClaim`, and parsed `values`. The builder stages CSV values in the browser and includes them in the Create draft request. Creation accepts at most 20 offers, 2,000 rows and 2 MB of JSON-encoded values per offer, 2,048 characters per value, and an 8 MB combined JSON request. Values are codes or valid HTTPS links without embedded credentials; exact duplicates within an offer are skipped. Regular claiming requires participant instructions and no redirect; a simplified draft permits at most one link-only redirect and can be saved before a redirect is selected. Simplified readiness is checked separately. Event configuration, role assignments, tracks, offers, inventory, and creation audit records are saved in one atomic database batch. Failed creation leaves staged values in the builder for retry. Creation assigns the creator as `event_admin` for the new event and normalizes active platform-admin assignment coverage for the new event. When an event Luma API ID and API key are present, the app registers the event webhook and stores the returned webhook ID and signing secret. Luma registration failures do not roll back event creation; the event stores failed webhook status for admin follow-up. Structured `agendaItems` accept optional `builderBlockType`, `builderFocusCost`, and `builderEnergyDelta` annotations per item (the dials score custom builder blocks). Every creation computes and persists the event's balance score and breakdown server-side; admin payloads expose `balanceScore` and `balanceBreakdown`, while public payloads exclude all builder metadata including agenda annotations. |
| Read event-builder catalog | `GET /api/events/builder/catalog` | event organizer or platform admin | Returns the canonical builder block definitions and paytable, event-type profiles, templates, and application-field keys. The action is absent from MCP discovery for other actors. |
| Analyze unsaved builder agenda | `POST /api/events/builder/analyze` | event organizer or platform admin | Validates an event type and agenda, then returns the canonical balance score, meter breakdown, and recommendations without persisting an event or draft. The optional MCP Apps resource is presentation-only. |
| Update event configuration | `PATCH /api/events/:eventId` | event admin or platform admin | Updates canonical common configuration fields, including schedule, structured `agendaItems`, images, optional event links such as `lumaEventUrl`, restricted `discordServerUrl`, and restricted `slidesUrl`, optional event Luma API ID and API key, location fields (`city`, `country`, and `address`; blank values are accepted, e.g. for online events), participant limit, `inPersonEvent`, application field visibility and requirement flags, and optional auto-approval. Meetup updates can change the private Call for talks schedule and ordered `talkProposalQuestions` before completion. After any proposal exists the feature cannot be disabled and its question definitions cannot change, but its closing timestamp can still change before completion. A changed question definition increments `talkProposalQuestionsRevision`; the conditional write fails if a first proposal wins concurrently. Luma email remains visible and required while Luma Sync is enabled. A field cannot be required while hidden, and field configuration remains editable after applications exist. Hackathon and Build updates can update ordered `tracks` with short descriptions, optional full descriptions, optional staff instructions, and optional resource links. Hackathon updates can also update submission schedule, team size, judging configuration, and submission-requirement toggles. Competition workflow fields are unavailable for Meetup and Build events. Track removals are rejected when existing submissions still reference the removed track. `lumaGuestListEnabled` turns the Luma guest list on or off. It can be true only while the event has both Luma credentials and a visible, required Luma email; a conflicting update is rejected. Turning it on while two active registrations of the event share a Luma email returns `409 luma_email_shared_in_event`, and the message names those people. Turning it off removes the private guest list and its refresh history. Updating the event Luma API ID, API key, or `lumaGuestListEnabled` retries event webhook registration and stores the latest webhook status. `checkInFlowEnabled` turns the check-in flow on or off, and `registrationQuestions` replaces the ordered registration questions. Both are accepted for every event type and at any time. The questions follow the Call for talks definition rules, with at most 20 questions; an invalid definition is rejected. `challenges` replaces the event's ordered challenge list and is accepted for every event type and at any time. The list holds at most 20 challenges; each challenge has a unique `id`, a `title`, `isPublished`, an optional `isOpenTrack`, and optional Markdown `staffInstructions`. The slides, materials and links of a challenge are saved with its challenge page. An invalid list is rejected, and the error details name the position and the problem of each invalid entry. `participantPhotosEnabled` allows or stops participant photos in the event gallery and is accepted for every event type and at any time; photos that participants already added stay in the gallery. Updates recompute and persist the event's balance score and breakdown from the merged configuration on every call. Agenda `builderBlockType`, `builderFocusCost`, and `builderEnergyDelta` annotations round-trip through updates. |
| Retry event Luma configuration | `POST /api/events/:eventId/luma/actions/retry-configuration` | event admin or platform admin | Re-runs event webhook registration using the event's stored Luma event API ID and API key. Success stores the webhook ID, signing secret, configured status, and event webhook URL for admin copy. Failure stores failed status and a concise error message while leaving the event configuration intact. While two active registrations of the event share a Luma email, the webhook is not registered and the stored error message names those people. |
| Import or refresh the Luma guest list | `POST /api/events/:eventId/luma/actions/sync-guest-list` | event admin or platform admin | Requires `lumaGuestListEnabled`. Fetches every guest of the configured Luma event across pages, up to 10,000 guests. It then adds or updates each guest in the private list by normalized email, removes guests that Luma no longer returns, records the refresh time, and brings matching applications in line with the same rules as webhook updates. The refresh reads the earliest valid ticket check-in for each guest and applies saved scans after approvals. The response carries only the approved and waiting guest counts and the number of approved, withdrawn and newly checked-in applications. Only the latest refresh for the same enabled connection can publish and reconcile. A superseded refresh returns `409 luma_guest_list_changed`. A failed current fetch preserves the list and records its failure. The action is audit logged. |
| Upload the Luma guest list | `POST /api/events/:eventId/luma/actions/upload-guest-list` | event admin or platform admin | Requires `lumaGuestListEnabled`; does not need Luma credentials. Accepts the guest CSV that Luma exports as the multipart field `file`, up to 5 MB and 10,000 guests, with `email` and `approval_status` columns. Every guest needs a valid email; one guest is kept per normalized email and the last row wins. The import stores email, approval status and the first check-in time. The optional `checked_in_at` column must be empty or contain a valid time. Other columns are ignored. The upload then replaces the private list and reconciles applications exactly like a refresh. Each applied scan records Luma's time on the approved registration with source `luma` and creates one `user_application.luma_check_in_recorded` audit entry. A recorded check-in is never changed or removed by an upload. A refused file changes nothing. The response carries only the approved and waiting guest counts and the number of approved, withdrawn and checked-in applications. The action is audit logged with the same counts. |
| Hide event | `POST /api/events/:eventId/actions/hide` | event admin or platform admin | Requires a non-empty reason. Sets hidden metadata without changing lifecycle state, removes the event from public and participant-facing reads, and writes an audit record. |
| Make event visible | `POST /api/events/:eventId/actions/unhide` | event admin or platform admin | Clears hidden metadata, restores normal visibility according to the event lifecycle state, and writes an audit record. |
| Open registration manually | `POST /api/events/:eventId/actions/open-registration` | event admin or platform admin | Allowed only from `draft` while the configured registration window is open. |
| Backfill Luma emails for legacy applicants | `POST /api/admin/events/:eventId/actions/backfill-luma-emails` | platform admin | Resolves stored legacy Luma usernames against the event's configured Luma integration and writes canonical `lumaEmail` values for users in that event who still need them. The result lists every account as updated or failed with a reason; one failed account does not stop the others. Unavailable for events that use the Luma guest list. |
| Upload event background image | `POST /api/events/:eventId/images/background` | event admin or platform admin | Accepts multipart upload for the background image, activates a new immutable object, and updates `backgroundImageUrl` to the platform-managed public image endpoint. A replaced object is recorded in the managed-media outbox in the same D1 mutation. |
| Remove event background image | `DELETE /api/events/:eventId/images/background` | event admin or platform admin | Clears `backgroundImageUrl` and records the previous immutable object in the managed-media outbox in the same D1 mutation. |
| Upload event banner image | `POST /api/events/:eventId/images/banner` | event admin or platform admin | Accepts multipart upload for the banner image, activates a new immutable object, and updates `bannerImageUrl` to the platform-managed public image endpoint. A replaced object is recorded in the managed-media outbox in the same D1 mutation. |
| Remove event banner image | `DELETE /api/events/:eventId/images/banner` | event admin or platform admin | Clears `bannerImageUrl` and records the previous immutable object in the managed-media outbox in the same D1 mutation. |
| Open submission manually | `POST /api/events/:eventId/actions/open-submission` | event admin or platform admin | Hackathon only. Allowed only when registration is closed and the configured submission window is open. |
| Stop submissions | `POST /api/events/:eventId/actions/start-judging-preparation` | event admin or platform admin | Hackathon only. Allowed only after the submission window closes and at least one submitted project exists. Moves the event into `judging_preparation` without locking submitted work yet. |
| Start blind review | `POST /api/events/:eventId/actions/start-blind-review` | event admin or platform admin | Allowed only after judging preparation is complete, `blindReviewCount > 0`, at least one submitted project exists, and the automatic judge pool has enough distinct judges. Locks submitted work, freezes prize eligibility, and creates blind-review assignments. |
| Start shortlist | `POST /api/events/:eventId/actions/start-shortlist` | event admin or platform admin | Allowed only from `blind_review` when `pitchReviewEnabled = true` and every active submission has the configured number of completed blind-review outcomes or has been removed from competition. Starting shortlist clears any previously saved shortlist state. Until admins save the shortlist, Operations shows the top ranked blind-review submissions as the default finalist boundary up to `shortlistFinalistCount`. |
| Start pitch | `POST /api/events/:eventId/actions/start-pitch` | event admin or platform admin | Allowed from `judging_preparation` for pitch-only events or from `shortlist` after admins select the ordered finalist set. In pitch-only events, this action locks submitted work, freezes prize eligibility, and seeds the pitch lineup from those newly locked submissions. It then freezes the ordered pitch lineup, resets live pitch progress, and opens the live pitch stage without creating judge assignments. When entered from `shortlist`, this action also enqueues shortlist emails for each active member of each finalist team. |
| Advance pitch presentation | `POST /api/events/:eventId/actions/advance-pitch-presentation` | event admin or platform admin | Allowed only during `pitch` while the saved lineup still has presentations remaining. Enables the first finalist presentation, advances to the next finalist, or marks the live lineup complete after the last presentation. |
| Start pitch review | `POST /api/events/:eventId/actions/start-pitch-review` | event admin or platform admin | Allowed only from `pitch` after admins complete the full saved live pitch lineup. Creates one pitch assignment per finalist submission per judge in the frozen pitch panel. |
| Start final deliberation | `POST /api/events/:eventId/actions/start-final-deliberation` | event admin or platform admin | Allowed from `blind_review` when pitch review is disabled after blind scoring is complete, or from `pitch_review` after at least one pitch review vote has been submitted and admins close pitch review using the submitted votes only. |
| Announce winners | `POST /api/events/:eventId/actions/announce-winners` | event admin or platform admin | Allowed only from `final_deliberation`. Persists the final ranking operationally, creates prize redemptions, and enqueues winner emails for frozen prize-eligible members of winning teams. This action does not make the public or account winners showcase visible yet. |
| Complete event | `POST /api/events/:eventId/actions/complete` | event admin or platform admin | For Hackathon events, allowed only after winners are announced and reveals the completed outcome showcase. For Meetup and Build events, allowed from `registration_open` and closes the registration-focused event without outcome generation. Unresolved Meetup talk proposals do not block completion, and decisions are unavailable afterward. |
| List caller-visible evaluation criteria | `GET /api/events/:eventId/evaluation-criteria` | public or authenticated user | Returns configured criteria and display order for a visible Hackathon. Rejected for Meetup and Build events. |
| Create evaluation criterion | `POST /api/events/:eventId/evaluation-criteria` | event admin or platform admin | Adds a criterion for a Hackathon. Rejected for Meetup and Build events. |
| Update evaluation criterion | `PATCH /api/events/:eventId/evaluation-criteria/:criterionId` | event admin or platform admin | Updates criterion fields and ordering. |
| Delete evaluation criterion | `DELETE /api/events/:eventId/evaluation-criteria/:criterionId` | event admin or platform admin | Deletes a criterion when no saved judge scores reference it. |
| List caller-visible prizes | `GET /api/events/:eventId/prizes` | public or authenticated user | Returns configured prize definitions for a visible Hackathon. Rejected for Meetup and Build events. |
| Create prize | `POST /api/events/:eventId/prizes` | event admin or platform admin | Adds a prize definition for a Hackathon. Rejected once the event reaches `winners_announced` or `completed`. |
| Update prize | `PATCH /api/events/:eventId/prizes/:prizeId` | event admin or platform admin | Updates prize configuration. Rejected once the event reaches `winners_announced` or `completed`. |

Notes:
- `participantsLimit` is an indicative planning target surfaced in admin approval workflows and does not reject staged or applied approval decisions by itself. When auto approval is enabled, it is also the capacity boundary for automatic approval.
- Event read payloads expose managed background and banner URLs with the exact current numeric revision and consumer variant. `displayBackgroundImageUrl` is the effective versioned display background image and uses the event-specific background image first, then the platform default event background image when configured.
- The public event background image route serves only the event-specific uploaded background image. It does not serve the platform default event background image.
- `autoApproveApplications` approves only new applications after required submission checks pass while approved participation is below `participantsLimit` when one is configured. Turning it on does not retroactively approve already submitted applications.
- Hackathon `blindReviewCount` accepts `0`, `1`, or `2`.
- Hackathon `pitchReviewEnabled` can be true with or without blind review.
- When blind review and pitch review are both enabled, `blindScoreWeightPercent` and `pitchScoreWeightPercent` default to `70` and `30` and must sum to `100`.
- Track configuration is managed as part of Hackathon create and update operations rather than through a separate admin domain in this version. A Build or Meetup update that sends tracks is refused with `hackathon_event_required`; a create ignores them.
- Removing a track clears participant-facing staff track display for affected staff assignments and selected-track references for affected applications.
- Public event discovery and detail responses expose only public-safe fields. They do not expose internal record identifiers, creator identifiers, or audit timestamps.
- Public current-terms references expose document type, version, title, and published time only.
- Event admin serialization includes `hiddenAt`, `hiddenByUserId`, and `hiddenReason`.
- Event admin serialization includes `lumaGuestListEnabled`. The account-event `settings` page adds the Luma guest list summary for event admins and platform admins: the approved, waiting and declined guest counts, the number of approved guests with a confirmed registration (`registeredGuestCount`), the number of registrations whose guest waits for a Luma approval (`waitingRegistrationCount`), the number of registrations with a Luma check-in (`lumaCheckInCount`), the latest time any Luma data arrived by refresh, upload, guest webhook or Luma check-in (`lastUpdateAt`), the last full refresh or upload time (`syncedAt`), and the latest refresh failure message. No response contains guest emails or individual guest statuses.
- Event admin serialization includes `checkInFlowEnabled` and `registrationQuestions`.
- Event admin serialization includes `challenges` with every challenge of the event, drafts included. No other event serialization includes challenges.
- Event admin serialization includes `participantPhotosEnabled`.
- Hidden events are not returned by public event serialization.
- Event lifecycle API actions remain successful even when shortlist or winner email queue enqueue fails.
- Lifecycle-forwarding actions reject while an event is hidden. Admin configuration, audit reads, and visibility restoration remain available while hidden.
- Queued shortlist, winner, and certificate email processing skips delivery when the event is hidden before the queue message is processed.

Testing:
- Unit: lifecycle transitions and guard rules.
- Integration: role enforcement, configuration persistence, and the challenge list rules and readers.
- End-to-end: admin lifecycle actions, staff-visible internal reads, public or authenticated reads, and publishing and reading challenges.

## Event Roles

Purpose:
- Manage event-scoped admin, staff, and judge assignments.

Operations:

| Operation | Method And Path | Actor | Guards And Notes |
| --- | --- | --- | --- |
| List role assignments | `GET /api/events/:eventId/roles` | event admin or platform admin | Returns explicit assignments for the event. |
| List published judges | `GET /api/events/:eventId/judges` | authenticated workspace user | Hackathon only. Returns the published judge roster for the account-scoped event workspace. SQL scopes the read to explicit judges and admin assignments with judging enabled, and the response uses only avatar-support data plus public profile-card fields. |
| Save the general staff instructions | `PUT /api/events/:eventId/staff-instructions` | event admin or platform admin | Replaces the general instructions for the event team with `staffInstructions`, Markdown of up to 20,000 characters after trimming. Returns the saved text and writes the audit action `event.staff_instructions_updated` without the text. |
| List published staff | `GET /api/events/:eventId/staff` | authenticated workspace user | Returns the published staff roster for the account-scoped event workspace. SQL scopes the read and staff-track lookup to explicit staff and admin assignments with staff visibility enabled, exposes only avatar-support data plus public profile-card fields, and includes each staff member's whole-event or track-specific display context. This route does not name a staff challenge; the `/rosters` page does. |
| Create or replace role assignment | `PUT /api/events/:eventId/roles/:userId` | event admin or platform admin | Supports `event_admin`, `staff`, and, for Hackathon events only, `judge` roles plus the `is_in_judge_pool`, `is_staff`, and nullable `staffTrackId` and `staffChallengeId` fields. `staffTrackId` is valid only when staff visibility is enabled and must reference a track from the same Hackathon or Build event. `staffChallengeId` is valid only when staff visibility is enabled and must be the `id` of a challenge or open track of the same event, published or not. A request with both a `staffTrackId` and a `staffChallengeId` is refused. |
| Remove explicit role assignment | `DELETE /api/events/:eventId/roles/:userId` | event admin or platform admin | Removes the explicit assignment. Platform-admin inheritance remains implicit. |
| Update role-assignment capability flags | `PATCH /api/events/:eventId/roles/:userId` | event admin or platform admin | Updates admin-only `is_in_judge_pool`, `is_staff`, and nullable `staffTrackId` fields without replacing the explicit role. `is_in_judge_pool` and `judge` are Hackathon-only. `staffTrackId` is display-only, is valid only when staff visibility is enabled, and must reference a track from the same Hackathon or Build event. `staffChallengeId` is display-only, follows the same rule as in the replace operation, and can be updated with the same request body. A staff member has a track or a challenge: a request that sets one of the two without naming the other clears the other. `judge` must remain in the automatic judge pool, `staff` must remain marked as staff, and non-admin staff and judges remain distinct. |

Testing:
- Unit: role invariants plus judge-pool and staff-flag rules.
- Integration: assignment uniqueness, permission enforcement, and published-roster visibility rules.
- End-to-end: admin role-management flows.

## Event Message Board

- The entry page and the optional event shell include `board` for approved participants and the event team. It contains posting permissions, the latest announcement, `hasMoreAnnouncements`, `questionCount`, `unansweredCount` and an empty question list. Other viewers receive `null`.
- `GET /api/account/events/:slug/board` returns the same summary for `boardRows=0`. A positive `boardRows` sets the size of each list of announcements and questions, with 20 items each by default. A reply moves its question to the top. Questions include `mine` for the caller's own participant questions and `isTeamQuestion` for team-authored pairs. The response omits author identities. The visible workspace refreshes an open board every 6 to 8 seconds. It requests the lists while expanded and the summary while collapsed.
- `POST /api/account/events/:slug/board` takes `kind` and a plain-text `body` of 1 to 2,000 characters after trimming. An approved participant can post a `question`. Staff and admins can post an `announcement`, an `answer` with a `questionId`, or a `qa` with the question in `body` and its required reply in `answer`. Both texts use the same length limits. Success returns the post ID, using the question's ID for an answer. Missing permission gives 403. A closed board or unavailable question gives 409.
- `GET /api/account/board-notifications` returns the caller's user ID and one entry per approved registration with an open board. Each entry has the event ID, slug, name, latest announcement time and latest time the team answered one of the caller's participant questions. Publishing a team Q&A triggers no alert. A browser with alerts on checks every 7 seconds while the site is open. It uses the first response as a baseline and groups changes by event and kind. Alerts omit message text.

## Event Gallery

Purpose:
- Support a protected event gallery in the account-scoped workspace and a selected public subset on the public event detail page.
- On-device face search reads the protected photo list without `view`, page by page. It skips hidden photos before requesting the revisioned previews, including when the caller can manage the gallery. "Photos of me" exists only in the browser. The service receives no selfie, face pattern, scores or list of matches. Opening a full photo or downloading it uses the usual gallery request.

Operations:

| Operation | Method And Path | Actor | Guards And Notes |
| --- | --- | --- | --- |
| List event gallery photos | `GET /api/events/:eventId/photos` | approved participant, judge, staff, event admin, or platform admin | Protected Gallery reads, uploads, and moderation return `404 event_not_found` for hidden events unless the caller is an event or platform admin. List responses contain photo metadata and account-scoped image URLs, oldest photo first, in pages: `page` (default `1`) and `page_size` (default `60`, at most `100`), with `page`, `pageSize`, and the `total` of the list in `meta`. `view` selects one named list: `event-team` (every photo of the event team), `highlighted`, `not-highlighted`, and `public` (parts of the event team list), or `participants` (the photos that participants added); without `view` the list holds every photo. `meta.viewCounts` counts each named list as the caller may see it. Each photo carries `isParticipantUpload` and `isHidden`. Hidden photos and the uploader of a participant photo are returned only to judges, staff, event admins, and platform admins. |
| Upload event gallery photos | `POST /api/events/:eventId/photos` | judge, staff, event admin, or platform admin; or an approved participant who finished the check-in flow, in an event that allows participant photos | Accepts multipart upload for one or more JPEG or PNG images, stores the originals in R2, derives image dimensions through the Worker `IMAGES` binding, stores a 720px preview and a 2400px full display picture of every photo next to its original, records gallery rows with image creation metadata when available, and enforces the authenticated upload rate limiter. New rows start unhighlighted and not public. An upload by a judge, staff member, event admin, or platform admin creates photos of the event team. An upload by a participant creates participant photos and answers `409 event_photo_participant_limit_reached` when it would give that participant more than 20 photos in the event. The quota applies to the entire upload in one transaction. A failed insert rolls back every row and removes its staged files. Other callers who can see the event receive `403 event_photo_manage_required`. A file whose content the gallery of the event already holds, by the SHA-256 fingerprint of its bytes, is not stored again and does not count toward the quota; the same holds for a file that comes twice in one request. The response names the photos that were added (`added`, with `id` and `fileName`) and the files that were left out (`skipped`, with `fileName`). |
| Update event gallery photo highlight | `PATCH /api/events/:eventId/photos/:photoId/highlight` | judge, staff, event admin, or platform admin | Updates whether the selected gallery photo appears in the highlighted account-scoped gallery view. This does not change public gallery visibility. A hidden photo answers `409 event_photo_hidden`. |
| Update event gallery photo public visibility | `PATCH /api/events/:eventId/photos/:photoId/public-visibility` | judge, staff, event admin, or platform admin | Updates whether the selected gallery photo appears in the public Gallery tab for the event. A hidden photo answers `409 event_photo_hidden`. |
| Hide or show a participant photo | `PATCH /api/events/:eventId/photos/:photoId/hidden` | judge, staff, event admin, or platform admin | Accepts `isHidden`. Only a participant photo can be hidden; another photo answers `409 event_photo_not_participant_upload`. Hiding a public photo also removes it from the public Gallery tab, with the same image-revision and public-content-revision changes as the public-visibility operation. Showing the photo again does not make it public. Writes an audit record. |
| Delete event photo | `DELETE /api/events/:eventId/photos/:photoId` | judge, staff, event admin, or platform admin | Removes the gallery row and records its immutable object in the managed-media outbox in the same D1 mutation. |
| Get protected event photo bytes | `GET /api/events/:eventId/photos/:photoId/image?variant=preview|original` | approved participant, judge, staff, event admin, or platform admin | Returns the stored 720px preview or the stored 2400px full display variant of the photo. When the address names the current `v`, the response lets the person's own browser keep the picture for one day (`Cache-Control: private, max-age=86400, immutable` with `Vary: Cookie`), and Cloudflare stores nothing; without `v` the picture is `private, no-store`. Adding `download=1` returns the uploaded original as a streamed attachment with its file name and content type and `private, no-store` browser/CDN headers. A hidden photo answers `404` for an approved participant in every variant and for the download. |
| List public event gallery photos | `GET /api/public/events/:slug/photos` | public or authenticated user | Returns only the gallery photos marked public for the exact public event slug, with public image URLs and no uploader identity data. A hidden photo is never returned. |
| Get public event gallery photo bytes | `GET /api/public/events/:slug/photos/:photoId/image?variant=preview|original` | public or authenticated user | Requires an explicit exact `variant` query value and returns the stored `preview` or full display `original` variant only when `v` equals the current gallery photo `image_revision` and the gallery photo remains public and not hidden on a public event. Invalid or stale versions return `404`. Adding `download=1` returns the uploaded original as a streamed attachment with its file name and content type, under the same visibility and revision checks; download requests bypass the public cache entrypoint and use `private, no-store` browser/CDN headers. |

Testing:
- Unit: photo-upload validation, protected image binding guards, and workspace-tab visibility helpers.
- Integration: approved-participant read access plus role-based upload, highlight update, public-visibility update, delete access, and public-gallery reads; participant uploads, the participant photo limit, and hiding and showing participant photos.
- End-to-end: account and public event Gallery tab read and management flows.

## Feedback

Purpose:
- Support anonymous post-event feedback submission from the public event area and restricted feedback-result review in the account workspace.

Operations:

| Operation | Method And Path | Actor | Guards And Notes |
| --- | --- | --- | --- |
| Submit public event feedback | `POST /api/public/events/:slug/feedback` | public or authenticated user | Allowed only after the event reaches `completed`. Accepts one explicit answer for each platform-defined feedback question for the event type: either a `1..5` rating or `null` for `Not applicable`, plus one optional free-text comment. Records anonymous event-scoped feedback and enforces a Cloudflare-backed per-IP rate limit for repeated submissions. |
| Get event feedback results | `GET /api/events/:eventId/feedback` | judge, staff, event admin, or platform admin | Returns event-scoped feedback results for the account workspace, including total response count, event-type-specific question labels and prompts, per-question rating distributions, rated-response counts, `Not applicable` counts, averages computed from rated responses only, and optional written comments. |

Testing:
- Unit: feedback payload validation, completed-state visibility rules, skip semantics, and result summarization.
- Integration: anonymous submission persistence, rate limiting, and restricted result visibility.
- End-to-end: public feedback form submission and account feedback-tab visibility.

## Event Terms

Purpose:
- Expose optional event-specific terms and manage versioned terms documents.

Operations:

| Operation | Method And Path | Actor | Guards And Notes |
| --- | --- | --- | --- |
| Get current event terms | `GET /api/events/:eventId/terms/current` | authenticated user | Returns the current `application_terms` and `winner_terms` references when present. |
| List terms versions for a type | `GET /api/events/:eventId/terms/:documentType/versions` | event admin or platform admin | Returns version history for the terms type. |
| Create terms version | `POST /api/events/:eventId/terms/:documentType/versions` | event admin or platform admin | Creates a new versioned terms document. |
| Set current terms reference | `POST /api/events/:eventId/terms/:documentType/actions/set-current` | event admin or platform admin | Updates the event's current terms reference for the given document type. |

Testing:
- Unit: versioning and current-reference rules.
- Integration: terms creation and reference updates.
- End-to-end: admin configuration flows that expose current terms to users later in the workflow.

## Applications

Purpose:
- Support event application submission, participant visibility, and admin review.

Operations:

| Operation | Method And Path | Actor | Guards And Notes |
| --- | --- | --- | --- |
| Submit application | `POST /api/events/:eventId/applications` | authenticated user | Allowed only in `registration_open`, only if no prior application exists, and only if the user profile satisfies the event's currently visible required profile fields. Requires exact-version acceptance only when the event has current application terms. Carries only the visible application fields: participation mode and optional teammate hints when participation mode is visible, `whyThisEvent` when visible, `proofOfExecutionUrl` when visible, and `aiKnowledgeLevel` when AI Knowledge is visible. A Hackathon registration may name one of the event's tracks in `selectedTrackId`; a track of another event, or any track in a Build or Meetup registration, is rejected with `400 event_track_invalid`. `proofOfExecutionUrl` accepts one or more comma-separated `http` or `https` links. `aiKnowledgeLevel` accepts `beginner`, `intermediate`, `advanced`, or an empty string unless visible AI Knowledge is required. For in-person events, also requires `inPersonAttendanceCommitment = true`. If configured, visible required fields must be non-empty. Hidden submitted fields are ignored. `registrationAnswers` carries `[{ questionId, value }]` for the event's registration questions: every required question must be answered, a choice must be one of the question's choices, and an answer to a question that the event does not have is rejected, all with `422 registration_answers_invalid`. The application stores one answer per current question together with the question text. When the event shows and requires a Luma email, has configured Luma sync, and does not use the Luma guest list, submission also verifies that the participant's saved `lumaEmail` is registered as a guest on that Luma event before the application is created. When the event uses the Luma guest list, submission instead looks up the saved `lumaEmail` in the private guest list without calling Luma: no guest or a declined guest rejects the submission with `luma_registration_required` and a message that tells the participant to register for the event on Luma first; an approved guest creates the application as `approved` with the standard approval email, regardless of `autoApproveApplications` and `participantsLimit`; any other guest status leaves the application `submitted`. An approved registration receives the matching guest’s unused check-in time in the same response. No Luma sync is enqueued for these events. An optional complete `talkProposal` payload is accepted only for an open Meetup Call for talks and creates the application and submitted proposal atomically after validating the current question-set revision and required answers. When `autoApproveApplications = true`, the created application is approved immediately and approval email/Luma sync side effects are enqueued only while approved participation is below the configured `participantsLimit`; after that limit is reached, new applications remain submitted for admin review. In an event that is linked to Luma, submission is refused with `409 luma_email_already_used` when another active application of the event already holds the caller's saved Luma email. |
| Get own application | `GET /api/events/:eventId/applications/me` | authenticated user | Returns the caller's application for the event, if present. |
| Choose own open track or challenge | `POST /api/events/:eventId/applications/me/actions/select-challenge` | approved participant | Stores the caller's choice of one published entry of the event's challenge list, or clears it. Accepts `{ challengeId }`, where `null` clears the choice. Requires the caller's own `approved` application and an event that is not `completed`; an entry that is not published or not in the list is rejected with `400 event_challenge_invalid`. Updates `selectedChallengeId`, writes an audit record with the previous and the new choice, and returns the serialized application. Responds `409 application_challenge_choice_unavailable` when a requirement is not met. |
| Select own event track | `POST /api/events/:eventId/applications/me/actions/select-track` | submitted or approved applicant | Stores the caller's selected Hackathon track on the caller's application. Other event types have no tracks and get `409 event_tracks_unavailable`. Accepts `{ trackId }`, requires the application to belong to the caller and be `submitted` or `approved`, requires the event to not be `completed`, requires the track to belong to the same event, updates `selectedTrackId`, writes an audit record, and returns the serialized application. |
| Verify own Luma email | `POST /api/events/:eventId/applications/me/actions/verify-luma-email` | approved user | Available only for the caller's approved application when the event shows and requires a Luma email, has configured Luma sync, and does not use the Luma guest list. Accepts a `lumaEmail`, rejects it with `409 luma_email_already_used` when another active application holds that email in an event that is linked to Luma and in which the caller has an active application, checks whether that email is registered as a guest on the configured Luma event, and saves it to the caller's platform profile only when Luma confirms the guest exists. A confirmed email immediately retries the caller's Luma approval sync through the same provider-update path used by queued Luma sync work and returns the updated application sync state. If Luma has no matching guest, the saved profile email and application sync state remain unchanged. |
| Withdraw own application | `POST /api/events/:eventId/applications/me/actions/withdraw` | authenticated user | Allowed only when the caller's application is `submitted` or `approved` and the caller has no active team membership in the event. Transitions the application to `withdrawn`, records `withdrawnAt`, writes an audit record, and enqueues Luma guest rejection when the event shows and requires a Luma email, has configured Luma sync, and does not use the Luma guest list. This operation does not delete the application record. |
| List event applications | `GET /api/events/:eventId/applications` | staff, event admin, or platform admin | Returns paginated application records for participant-visibility and review workflows, including `selectedTrackId` for track chips and approved-participant track filters plus `isEventStaff` for current staff-designation filtering in the participant roster. Supports `page`, `page_size` up to `100`, and optional `status`; response metadata includes total count and status counts. Staff access is read-only, except for checking in approved participants. |
| Withdraw application | `POST /api/events/:eventId/applications/:applicationId/actions/withdraw` | event admin or platform admin | Allowed only when the target application is `submitted` or `approved`. Transitions the application to `withdrawn`, records `withdrawnAt`, writes an audit record, and enqueues Luma guest rejection when the event shows and requires a Luma email, has configured Luma sync, and does not use the Luma guest list. If the participant still has an active team, the operation removes that membership when the team can remain valid. If the participant is the last active member or last active admin, the operation dissolves the team, closes pending join requests, and is blocked when doing so would affect an active draft, submitted, or locked submission. |
| Restore withdrawn application | `POST /api/events/:eventId/applications/:applicationId/actions/undo-withdrawal` | event admin or platform admin | Allowed only when the target application is `withdrawn` and the event is `registration_open`. Clears withdrawal, staged decision, review, and check-in fields and keeps the registration answers, then follows the same post-registration outcome as a new application. If automatic approval is enabled and approved participation is below `participantsLimit` when one is configured, the application is approved immediately and the standard approval email and Luma approval sync side effects are enqueued. Otherwise, the application returns to submitted review. In an event that uses the Luma guest list, the restored application is instead approved only when the participant's Luma guest is approved. Restoration does not restore team membership, dissolved teams, or closed join requests. In an event that is linked to Luma, restoration is refused with `409 luma_email_already_used` while another active application of the event holds the participant's Luma email. |
| Check in participant | `POST /api/events/:eventId/applications/:applicationId/actions/check-in` | staff, event admin, or platform admin | Records a staff check-in for an approved application of the event in the path. Sets `checkedInAt` to the current time and `checkInSource` to `staff` only when the application has no check-in yet, writes one audit record with the acting user, and returns the serialized application. When the participant is already checked in, or an event admin marked the participant as joined, the operation returns the current application without changing it and without an audit record. Responds `409 application_not_approved` for a `submitted`, `rejected`, or `withdrawn` application, and `409 application_marked_not_joined` when an event admin marked the participant as not joined. |
| Override participant attendance | `POST /api/events/:eventId/applications/:applicationId/actions/override-check-in` | event admin or platform admin | Allowed only for approved applications. Marks the participant joined or not joined, recording the acting admin and time. Sending the active decision again clears the override back to the recorded check-in. Effective attendance (the override when present, otherwise the recorded check-in) gates participation certificates. The action is audit logged. |
| Set own certificate generation | `POST /api/events/:eventId/applications/me/actions/set-certificate-visibility` | approved user | Disables or enables the caller's own participation certificate generation. Allowed only for the caller's approved application; disabled certificates respond not found on every public certificate read and account surfaces do not show the certificate link to the participant. The action is audit logged. |
| Set participant certificate revocation | `POST /api/events/:eventId/applications/:applicationId/actions/set-certificate-revocation` | event admin or platform admin | Revokes or restores certificate access for an approved participant. Revocation is allowed only while the participant currently has certificate access: effective attendance is true, participant certificate generation is not disabled, and certificate access is not already revoked. Restoring clears admin revocation and makes the certificate available again only when the participant is otherwise certificate-eligible. The action is audit logged. |
| Set own staff certificate visibility | `POST /api/events/:eventId/staff/me/actions/set-certificate-visibility` | current staff, including admins marked as staff | Accepts `{ hidden: boolean }` for the caller's assignment at a completed, publicly visible event. Returns `certificateHiddenAt` and records the change in the audit log. |
| Set staff certificate revocation | `POST /api/events/:eventId/staff/:userId/actions/set-certificate-revocation` | event admin or platform admin | Accepts `{ revoked: boolean }` for a current staff member at a completed, publicly visible event. Only an available certificate can be revoked. Restoring leaves the owner's visibility choice intact. Returns `certificateRevokedAt` and records changes in the audit log. |
| Send certificate emails | `POST /api/events/:eventId/applications/actions/send-certificate-emails` | event admin or platform admin | Reserves and queues thank-you emails for eligible participants and, after completion, current staff. Each application or assignment needs a visible, unrevoked certificate, a valid account email, and no queued or successful send. Delivery rechecks eligibility and the address. Counts cover both groups. The returned `applications` list contains participants only. The action is audit logged. |
| Stage application approval | `POST /api/events/:eventId/applications/:applicationId/actions/approve` | event admin or platform admin | Persists `pre_approval_status = approved` for a `submitted` application without changing canonical status. |
| Stage application rejection | `POST /api/events/:eventId/applications/:applicationId/actions/reject` | event admin or platform admin | Persists `pre_approval_status = rejected` for a `submitted` application without changing canonical status. |
| Apply staged application decisions | `POST /api/events/:eventId/applications/actions/apply-staged-decisions` | event admin or platform admin | Applies all staged decisions for `submitted` applications, transitions canonical status, records reviewer metadata, enqueues participant-facing decision emails, and enqueues Luma guest-status sync when the event shows and requires a Luma email, has configured Luma sync, and does not use the Luma guest list. |

Testing:
- Unit: application guard and state-transition rules.
- Integration: exact-version acceptance persistence, review actions, staff check-in permissions, idempotency, and interplay with Luma check-ins and the admin attendance override, and the registration answer checks, stored answers, and readers.
- End-to-end: applicant, staff visibility, staff check-in, admin review, and the participant's next step around check-in.

Operational notes:
- Application review API actions remain successful even when queue enqueue fails.
- Queue-consumer delivery outcomes are retried under queue retry policy and provider-aware retry guards.
- Queue enqueue outcomes are recorded in audit metadata for operational visibility.
- Luma-enabled events persist per-application Luma sync state so admins can identify manual Luma follow-up after asynchronous sync failures. Events that use the Luma guest list send nothing to Luma and keep `lumaSyncStatus` null.
- Application reads expose `checkedInAt` and `checkInSource` when a Luma check-in, a simplified claim, or a staff check-in recorded that the approved participant attended.
- Application reads expose `selectedTrackId` when the participant has selected a track of a Hackathon, and `selectedChallengeId` when a confirmed participant has chosen an open track or challenge.
- Writes that assign a second active registration the same normalized Luma email in one linked event return `409 luma_email_already_used`, including account updates and restores. The admin backfill reports such an account as failed in its result and continues with the other accounts.
- Application reads expose `registrationAnswers`: one answer per registration question of the event at submission, each with `questionId`, `prompt`, and `value`. It is empty when the registration form had no questions.
- Withdrawn applications remain in the account-scoped event workspace as retained records rather than disappearing from history.
- Public registration entry is available only while the event is in `registration_open`.
- The public registration route `/events/:slug/register` is a narrow application-entry flow rather than a participant workspace. Anonymous visitors are sent to Auth0 login, authenticated users without a platform account are sent to account completion, existing applicants are sent to `/account/events/:slug`, and users without an application are sent back to the public event detail page when registration is no longer open.
- Public registration copy should stay focused on completing and submitting an application. Application status, approval outcome, team formation follow-up, and other ongoing participant workflow belong in the account-scoped event workspace.

## Talk Proposals

Purpose:
- Support one private Talk proposal per registered Meetup participant and read-only staff review with final admin decisions.

Operations:

| Operation | Method And Path | Actor | Guards And Notes |
| --- | --- | --- | --- |
| Get own proposal | `GET /api/events/:eventId/talk-proposals/me` | authenticated applicant | Returns only the caller's retained proposal or null. A later rejected or withdrawn application does not hide it. |
| Create own proposal draft | `POST /api/events/:eventId/talk-proposals/me` | submitted or approved Meetup participant | Requires an enabled open Call for talks and no existing proposal. Accepts title, abstract, optional HTTP(S) `demoOrSlidesUrl`, the current `questionSetRevision`, and private ordered `answers`. The revision is checked again by the conditional insert. |
| Update own proposal draft | `PATCH /api/events/:eventId/talk-proposals/me` | proposal owner | Requires `draft`, an open Call for talks, a currently submitted or approved application, the retained question-set revision, and answers whose types and choices match the event definition. Submitted and decided content is read-only. |
| Submit or resubmit own proposal | `POST /api/events/:eventId/talk-proposals/me/actions/submit` | proposal owner | Requires `draft`, an open Call for talks, current eligibility, valid proposal content, every required custom answer, and confirmed acknowledgments. Saves the submitted form fields, answers, status, and submission time together. |
| Withdraw own proposal | `POST /api/events/:eventId/talk-proposals/me/actions/withdraw` | proposal owner | Requires `submitted`, an open Call for talks, and current eligibility. Decisions cannot be withdrawn. |
| Revise own proposal | `POST /api/events/:eventId/talk-proposals/me/actions/revise` | proposal owner | Requires `withdrawn`, an open Call for talks, and current eligibility. Returns the proposal to editable `draft`. |
| List event talk proposals | `GET /api/events/:eventId/talk-proposals` | staff, event admin, or platform admin | Returns paginated private proposals with `page`, `page_size` up to `100`, and optional status filter. Retains rows when owner application status later changes. |
| Get talk proposal detail | `GET /api/events/:eventId/talk-proposals/:proposalId` | staff, event admin, or platform admin | Returns the exact private proposal and owner/application review context. Staff access is read-only. |
| Accept talk proposal | `POST /api/events/:eventId/talk-proposals/:proposalId/actions/accept` | event admin or platform admin | Conditionally changes a still-`submitted` proposal when the event is not completed. Allowed after the Call for talks closes. Accepts an optional speaker-facing `message`, records reviewer metadata and durable pending email state together, and attempts enqueue without rolling back the decision if enqueue fails. |
| Reject talk proposal | `POST /api/events/:eventId/talk-proposals/:proposalId/actions/reject` | event admin or platform admin | Conditionally changes a still-`submitted` proposal when the event is not completed. Allowed after the Call for talks closes. Accepts an optional speaker-facing `message`, records reviewer metadata and durable pending email state together, and attempts enqueue without rolling back the decision if enqueue fails. |

Operational notes:
- Acceptance and rejection are final and do not create, update, or synchronize public speaker records or agenda items.
- Decision messages include the outcome, optional admin message, and account-workspace link.
- A scheduled reconciler claims pending or retryable delivery rows and republishes the same deterministic delivery ID without repeating or changing the decision.
- Queue delivery is at least once. Durable expiring claims prevent concurrent sends and completed duplicates; deterministic email metadata supports provider-side duplicate suppression. A crash after provider acceptance but before the sent-state write can still result in a later retry.
- Enqueue and delivery attempts and outcomes are stored and audited without logging proposal title, abstract, demo-or-slides URL, or decision-message text.
- Account deletion removes the caller's private proposal and delivery state.

## Teams

Purpose:
- Support team creation, discovery, internal visibility, and team management.

Operations:

| Operation | Method And Path | Actor | Guards And Notes |
| --- | --- | --- | --- |
| List teams | `GET /api/events/:eventId/teams` | approved user, team member, team admin, staff, event admin, or platform admin | Team summaries include the optional team bio. Participant-facing reads exclude dissolved teams with no active members. Staff, event-admin, and platform-admin reads can still include dissolved teams for operational context. Staff access is read-only and is not limited to the participant team-formation window. The participant workspace can use filters to render all teams, joinable teams, solo teams, or multi-person teams. |
| Get team detail | `GET /api/events/:eventId/teams/:teamId` | approved user, team member, team admin, staff, event admin, or platform admin | Returns team fields, including the optional team bio, active members, join openness, and the participant workspace mode according to visibility rules. Participant-facing reads exclude dissolved teams with no active members. Staff, event-admin, and platform-admin reads can still include dissolved teams for operational context. Staff access is read-only. |
| Create team | `POST /api/events/:eventId/teams` | approved user | Allowed only in `registration_open` or `submission_open` for an approved participant without an active team membership in the event. Accepts the initial team name, optional team bio, join openness, and the requested participant workspace mode. Creator becomes an admin member automatically. The participant workspace uses this route both for explicit solo participation and for regular team creation from the no-team workspace. Initial slug is derived from the submitted team name plus a random 4-digit suffix. |
| Update team profile | `PATCH /api/events/:eventId/teams/:teamId` | team admin | Updates the team name and optional team bio. When the name changes, the team slug is regenerated as a new unique slug derived from the updated name. |
| Update join openness | `PATCH /api/events/:eventId/teams/:teamId/join-policy` | team admin | Controls `is_open_to_join_requests`. |
| Leave team | `POST /api/events/:eventId/teams/:teamId/actions/leave` | team member or team admin | Allowed when at least one active admin remains after the leave. During `registration_open` or `submission_open`, the last active member can also leave if the team has no active draft, submitted, or locked submission; that leave dissolves the team and closes outstanding join requests. After submission closes, at least one active team member must remain. |
| Make member admin | `POST /api/events/:eventId/teams/:teamId/members/:userId/actions/make-admin` | team admin | Allowed only for another active non-admin member of the team. |
| Remove member | `POST /api/events/:eventId/teams/:teamId/members/:userId/actions/remove` | team admin | Allowed only if at least one active admin remains after removal. |

Testing:
- Unit: one-team-per-event, active-admin, and active-member rules.
- Integration: team creation, profile updates, join openness, and membership updates.
- End-to-end: approved-user, staff visibility, and team-admin management flows.

## Team Join Requests

Purpose:
- Support requests to join open teams and team-admin review.

Operations:

| Operation | Method And Path | Actor | Guards And Notes |
| --- | --- | --- | --- |
| Create join request | `POST /api/events/:eventId/team-join-requests` | approved user | Allowed only during team-formation states and only for open teams with available capacity. |
| List team join requests | `GET /api/events/:eventId/teams/:teamId/join-requests` | team admin | Returns pending and decided requests for the team. |
| Cancel own pending join request | `POST /api/events/:eventId/team-join-requests/:requestId/actions/cancel` | requesting user | Allowed only while the request remains `pending`. |
| Approve join request | `POST /api/events/:eventId/team-join-requests/:requestId/actions/approve` | team admin | Requires approved application, capacity, openness, and no active team membership elsewhere in the event. |
| Reject join request | `POST /api/events/:eventId/team-join-requests/:requestId/actions/reject` | team admin | Transitions `pending` to `rejected`. |

Testing:
- Unit: join-request state guards and membership constraints.
- Integration: request creation and review effects on memberships.
- End-to-end: approved-user request flows and team-admin review flows.

## Submissions

Purpose:
- Support team-owned submission creation, editing, submission, withdrawal, and admin disqualification.

Operations:

| Operation | Method And Path | Actor | Guards And Notes |
| --- | --- | --- | --- |
| Get team submission | `GET /api/events/:eventId/teams/:teamId/submission` | team member, team admin, event admin, or platform admin | Returns the current submission if present, including the selected track when one exists. |
| Create submission draft | `POST /api/events/:eventId/teams/:teamId/submission` | team admin | Allowed only in `submission_open`. When the event has configured tracks, the body must select exactly one valid track for that event. `summary`, `repositoryUrl`, and `demoUrl` are required only when the event configuration enables those submission requirements. |
| Update submission | `PATCH /api/events/:eventId/teams/:teamId/submission` | team admin | Allowed in `submission_open` and in `judging_preparation` until the submission is locked. When the event has configured tracks, the body must keep a valid selected track. `summary`, `repositoryUrl`, and `demoUrl` are required only when the event configuration enables those submission requirements. |
| Toggle completed project public visibility | `PATCH /api/events/:eventId/teams/:teamId/submission/public-visibility` | team admin | Allowed only after `completed` for locked non-winning submissions. Updates whether the project appears in the separate completed published-projects section. |
| Submit project | `POST /api/events/:eventId/teams/:teamId/submission/actions/submit` | team admin | Allowed in `submission_open` and in `judging_preparation` until the submission is locked. Accepts the current project form, validates the required fields and track selection, and saves those values with the submitted status in one write. |
| Withdraw submission | `POST /api/events/:eventId/teams/:teamId/submission/actions/withdraw` | team admin | Allowed only until submitted work is locked for judging. |
| Withdraw submission on team request | `POST /api/events/:eventId/teams/:teamId/submission/actions/admin-withdraw` | event admin or platform admin | Allowed only until submitted work is locked for judging. The body must include `requestedByUserId`, and that user must be an active team admin of the submission's team. |
| Disqualify submission | `POST /api/events/:eventId/teams/:teamId/submission/actions/disqualify` | event admin or platform admin | Used instead of withdrawal once review-phase removal rules apply. |
| List no-submission teams | `GET /api/events/:eventId/no-submission-teams` | event admin or platform admin | Returns the computed operational section for approved teams with no active submitted submission. |
| Get submission summary | `GET /api/events/:eventId/submissions/summary` | event admin or platform admin | Returns aggregate team/submission counts for Operations without returning team or submission rows. |

Testing:
- Unit: submission-state and withdrawal or disqualification rules.
- Integration: create, update, submit, withdraw, disqualify, and no-submission derived reads.
- End-to-end: team-admin submission flows and admin removal flows.

## Judging

Purpose:
- Support blind judging, pitch judging, assignment operations, and review outcomes.

Operations:

| Operation | Method And Path | Actor | Guards And Notes |
| --- | --- | --- | --- |
| List active judge assignments | `GET /api/events/:eventId/judging/assignments` | assigned judge, event admin, or platform admin | Judges see only their assignments for the current judging stage. Blind assignments render in blind view. Pitch assignments render in the open pitch view. Admin operational assignment views are paginated and support `page` and `page_size` up to `100`. |
| Get judging summary | `GET /api/events/:eventId/judging/summary` | event admin or platform admin | Returns aggregate judging assignment counts for Operations without returning assignment rows. |
| Get assignment detail | `GET /api/events/:eventId/judging/assignments/:assignmentId` | assigned judge, event admin, or platform admin acting through assignment review | Blind-review responses exclude team identity and include anonymized application information plus the selected submission track. Pitch-review responses expose project name, team name, and full finalist submission detail. |
| Save in-progress blind-review criterion scores | `PATCH /api/events/:eventId/judging/assignments/:assignmentId` | assigned judge, event admin, or platform admin acting through assignment review | Allowed only for `blind_review` assignments in `judge_started`. Persists the provided subset of criterion scores without completing the review. Completed blind reviews must still include every criterion. |
| Start assigned review | `POST /api/events/:eventId/judging/assignments/:assignmentId/actions/start` | assigned judge, event admin, or platform admin acting through assignment review | Transitions `assigned` to `judge_started`. |
| Complete assigned review | `POST /api/events/:eventId/judging/assignments/:assignmentId/actions/complete` | assigned judge, event admin, or platform admin acting through assignment review | Records blind-review criterion scores for `blind_review` assignments or a `pitchScore` plus optional comment for `pitch_review` assignments. |
| Skip assigned review | `POST /api/events/:eventId/judging/assignments/:assignmentId/actions/skip` | assigned judge, event admin, or platform admin acting through assignment review | Blind-review assignments create a new active assignment for another eligible judge with the lowest blind-review load. Pitch-review assignments are marked skipped and excluded from the pitch average. |
| Mark assignment ineligible | `POST /api/events/:eventId/judging/assignments/:assignmentId/actions/mark-ineligible` | assigned judge, event admin, or platform admin acting through assignment review | Records ineligibility at the assignment level. |
| Reassign unstarted assignment | `POST /api/events/:eventId/judging/assignments/:assignmentId/actions/reassign` | event admin or platform admin | Allowed only for `blind_review` assignments before review has started. |
| Force assignment to skipped | `POST /api/events/:eventId/judging/assignments/:assignmentId/actions/force-skip` | event admin or platform admin | Used when the assigned judge cannot complete review. Blind-review force-skip triggers replacement assignment creation. Pitch-review force-skip excludes that vote from the pitch average. |
| Revert ineligibility decision | `POST /api/events/:eventId/judging/assignments/:assignmentId/actions/revert-ineligibility` | event admin or platform admin | Reopens the assignment's eligibility status without changing the assignment's stage-specific visibility rules. |

Testing:
- Unit: blind-view, pitch-view, reassignment, score-normalization, and review-state rules.
- Integration: assignment state transitions, blind-load balancing, pitch-panel assignment creation, and missing-vote behavior.
- End-to-end: judge persona blind-review flows, pitch-review flows, and admin intervention flows.

## Shortlist

Purpose:
- Expose blind-review ordering plus manual shortlist ordering and finalist selection for pitch-enabled events.

Operations:

| Operation | Method And Path | Actor | Guards And Notes |
| --- | --- | --- | --- |
| Get leaderboard | `GET /api/events/:eventId/leaderboard` | judge, event admin, or platform admin | Returns the computed scored ordering for the enabled scoring stages completed so far. During blind review, shortlist, and `pitch`, this is the blind-review leaderboard. During or after pitch review, this is the weighted final scoreboard. |
| Get shortlist view | `GET /api/events/:eventId/shortlist` | judge, event admin, or platform admin | Returns the blind shortlist ordering visible during `shortlist`, including the current finalist boundary and finalist order. The shortlist view remains blind with respect to team identity. |
| Select pitch finalists | `POST /api/events/:eventId/shortlist/actions/select-finalists` | event admin or platform admin | Persists the full ordered shortlist plus the leading finalist subset that advances to the live `pitch` stage. Allowed only during `shortlist`. |

Testing:
- Unit: shortlist guard, blind-ordering, and finalist-selection rules.
- Integration: leaderboard and shortlist response behavior.
- End-to-end: blind-review visibility and admin finalist-selection flows.

## Final Deliberation

Purpose:
- Expose the final weighted score review and ranking-adjustment process before winner announcement.

Operations:

| Operation | Method And Path | Actor | Guards And Notes |
| --- | --- | --- | --- |
| Get final deliberation view | `GET /api/events/:eventId/final-deliberation` | judge, event admin, or platform admin | Returns the final weighted scoreboard, score breakdown by enabled stage, and the current final-deliberation order. When no explicit final order has been saved yet, the ranked entries default to combined-score order. |
| Reorder final ranking | `POST /api/events/:eventId/final-deliberation/actions/reorder` | event admin or platform admin | Adjusts final ranking order without mutating underlying blind or pitch scores. |

Testing:
- Unit: final-deliberation guard, score-breakdown, and ranking-override rules.
- Integration: final-deliberation response behavior and ranking override persistence.
- End-to-end: final ranking review and admin reorder flows.

## Winners

Purpose:
- Expose final winner state after final deliberation.

Operations:

| Operation | Method And Path | Actor | Guards And Notes |
| --- | --- | --- | --- |
| Get winners | `GET /api/events/:eventId/winners` | public or authenticated user after completion | Returns the completed winners showcase with prize, project, and published winning-team details. Completed reads use the generated outcome cache. |
| Get published projects | `GET /api/events/:eventId/published-projects` | public or authenticated user after completion | Returns the separate completed published-projects section with opted-in non-winning locked projects and published team-member details. Completed reads use the generated outcome cache, which is refreshed when eligible project visibility changes. |

Testing:
- Unit: winner visibility guards.
- Integration: state-dependent winner reads.
- End-to-end: post-announcement winner visibility.

## Prize Redemption

Purpose:
- Support Hackathon prize-eligibility reads and winner redemption flows.

Operations:

| Operation | Method And Path | Actor | Guards And Notes |
| --- | --- | --- | --- |
| List prize eligibility and redemptions for an event | `GET /api/events/:eventId/prize-redemptions` | event admin or platform admin | Hackathon only. Returns operational redemption records and eligibility context. Ranking context is omitted by default and included only when `include_rankings=true`. |
| Get own pending prize redemptions | `GET /api/prize-redemptions/me` | prize recipient | Returns the caller's redemption tasks across events. Member-scoped redemptions appear for the eligible user. Team-scoped redemptions appear for active team admins of the winning team. |
| Submit prize redemption | `POST /api/prize-redemptions/:redemptionId/actions/redeem` | prize recipient | Requires legal name and exact-version acceptance of the current winner terms for the event. Team-scoped redemption requires active team-admin access to the winning team. |

Testing:
- Unit: prize-eligibility freeze and winner-terms acceptance rules.
- Integration: redemption writes and restricted operational reads.
- End-to-end: prize-recipient redemption flows and admin visibility.

## Event Credits

Purpose:
- Support event admin-managed credit inventory and approved-participant or staff credit claims.

Operations:

| Operation | Method And Path | Actor | Guards And Notes |
| --- | --- | --- | --- |
| List participant-visible credits for an event | `GET /api/events/:eventId/credits` | approved participant, event staff, event admin, or platform admin | Returns ordinary credit offers. An approved participant or event staff member also receives their own claim state for each offer, including an approved participant who has not finished the check-in flow. Simplified-only offers are omitted. |
| List admin credit inventory for an event | `GET /api/events/:eventId/admin/credits` | event admin or platform admin | Returns ordinary offers, inventory counts, and claim records for the event. Simplified-only offers are omitted. |
| Create credit offer | `POST /api/events/:eventId/credits` | event admin or platform admin | Creates one event credit offer with participant-facing name and markdown description fields. |
| Update credit offer | `PATCH /api/events/:eventId/credits/:creditId` | event admin or platform admin | Updates participant-facing credit-offer metadata, including the markdown description. |
| Import credit inventory into an offer | `POST /api/events/:eventId/credits/:creditId/import` | event admin or platform admin | Accepts a single-column CSV upload and appends one redeemable value per non-empty row. |
| Claim one credit from an offer | `POST /api/events/:eventId/credits/:creditId/actions/claim` | approved participant or event staff | Returns the caller's existing assigned value for that offer when already claimed; otherwise atomically assigns one unclaimed uploaded value. For an approved participant with unfinished required check-in, the response is `409 event_credit_event_completed` after event completion and `409 event_credit_check_in_flow_unfinished` before then. Staff are exempt. Previously assigned values remain readable. When the offer has no unclaimed value left, the caller receives `409 event_credit_sold_out`. |
| Delete an unclaimed credit offer | `DELETE /api/events/:eventId/credits/:creditId` | event admin or platform admin | Deletes the offer and inventory only when no inventory row has been claimed. |
| Get simplified claiming readiness | `GET /api/events/:eventId/simplified-claiming` | event admin or platform admin | Returns the attendee count, simplified giveaway list, per-giveaway availability and detected link/code counts, redirect selection and readiness, locked state, absolute redemption URL based on the configured public application URL, and non-sensitive setup issues. |
| Import simplified claiming rewards | `POST /api/events/:eventId/simplified-claiming/rewards/import` | event admin or platform admin | Accepts a bounded single-column CSV of codes or HTTPS links. With a `creditId`, appends exact new values to that giveaway; otherwise requires `name` and optional Markdown `description` and atomically creates the giveaway with its inventory. Detects formats on both client and server, rejects invalid link-like values, and restricts the redirect giveaway to HTTPS links. Up to 2 MB and 2,000 rows per upload, 2,048 characters per value, and 20 giveaways per event. Remains available after claiming begins. |
| Update simplified giveaway | `PATCH /api/events/:eventId/simplified-claiming/rewards/:creditId` | event admin or platform admin | Accepts `name` (up to 200 characters), Markdown `description` (up to 2,000 characters), and `redirectOnClaim`. Selecting a link-only giveaway clears the previous selection. Redirect selection is fixed after the first claim. |
| Import simplified claiming attendees | `POST /api/events/:eventId/simplified-claiming/attendees/import` | event admin or platform admin | Accepts multipart `file` and `action`. The full Luma CSV must include `email`, `first_name`, `last_name`, `approval_status` and `checked_in_at`. Only approved, checked-in guests qualify. `preview` returns counts and invitation availability without writes. `import` merges by normalized email. `import_and_email` also queues personal invitations for newly inserted addresses during open claiming. |
| Import existing Luma check-ins | `POST /api/events/:eventId/simplified-claiming/attendees/import-check-ins` | event admin or platform admin | Requires simplified Meetup claiming and saved Luma credentials. Fetches approved guests across pages, up to 10,000 guests, and merges only guests with a checked-in ticket by normalized email. Does not create applications, send Luma decisions, or reset claims. Repeated imports are safe; failed fetches do not mutate eligibility. |
| Get own simplified claim state | `GET /api/events/slug/:slug/simplified-claim` | authenticated platform user with current legal consent | Returns the account’s assigned `giveaways` and nullable `redirectUrl` or a ready, unavailable, closed, or sold-out state. Ready includes `matched` and the verified matching email or saved Luma email. `closed` identifies a configured claim whose registration window has ended; private setup failures remain `unavailable`. |
| Claim simplified Meetup giveaways | `POST /api/events/slug/:slug/simplified-claim/actions/redeem` | authenticated platform user with current legal consent | Accepts either `lumaEmail` or `invitation`. During open registration, checks the normalized email or event-scoped token digest, consumes attendee eligibility once, approves an absent or submitted application, atomically assigns one available value per giveaway, skips exhausted giveaways, records attendance, and queues one receipt containing all assigned values to the participant's account email. Returns assigned `giveaways` with name, description and value. Only a single-giveaway event returns a non-null `redirectUrl`. Repeated claims return the original result without assigning more values or queuing another receipt. |

The `/events/:slug/redeem` page is unlinked, `noindex`, `nofollow`, and uses a no-referrer policy. Simplified-only offers are omitted from participant and admin credit listings, and their generic metadata, inventory-import, and manual-claim routes are rejected. Disabling the event setting does not expose or convert their inventory.

Testing:
- Unit: participant eligibility, URL-versus-code presentation helpers, and single-claim guards.
- Integration: admin inventory writes, unique append behavior for both simplified CSV imports before and after claiming begins, readiness and configuration locking, sold-out responses, ordinary atomic claims, the check-in flow guard of ordinary claims, and simplified transactional redemption.
- End-to-end: credit claims on the account event Overview tab plus QR scan, authentication/account consent, attendee matching, external redirect, repeat redirect, and admin attendance visibility.

## Audit

Purpose:
- Expose restricted audit reads for sensitive or operationally important actions.

Operations:

| Operation | Method And Path | Actor | Guards And Notes |
| --- | --- | --- | --- |
| List audit records for an event | `GET /api/events/:eventId/audit` | event admin or platform admin | Returns audit records relevant to the event scope. |
| List platform audit records | `GET /api/audit` | platform admin | Returns platform-wide audit records for sensitive actions such as account deletion and admin operations. |

## Model Context Protocol

`POST /mcp` is the single stateless Streamable HTTP endpoint. It accepts only
`Authorization: Bearer <credential>`. The credential can be an Auth0 OAuth
access token for the configured MCP resource, or a named
manual MCP access token issued from account settings. Session cookies do not
authenticate it. The endpoint handles initialization, `tools/list`, and `tools/call`.
Deployment host and present browser Origin values must match configured
allowlists.

`GET /.well-known/oauth-protected-resource` publishes the canonical MCP
resource, Auth0 authorization server, and supported bearer method. An unauthenticated `/mcp` response links to that metadata through
`WWW-Authenticate`. Auth0 publishes its own authorization-server discovery and
owns Authorization Code with PKCE, consent, refresh, and revocation. Auth0
registers new clients automatically from a valid HTTPS Client ID Metadata
Document (CIMD) at the `client_id` URL and checks the requested redirect
against that document. Dynamic Client Registration (DCR) stays disabled.
The default third-party user grant permits `mcp`. The server validates the signature, issuer, expiry,
resource audience, subject and client identity. Strict third-party access
tokens can omit custom scopes.

`tools/list` returns the same definitions for every account. Each tool
declares OAuth through `securitySchemes` with an empty scope set.
`discover_actions` returns current action IDs grouped by tool, optionally
filtered by domain. With an action ID it returns the execution tool, effect,
description and input schema. Execution requires the action ID and an explicit
input object. Each action maps to one shared REST operation. REST and MCP
preserve the same structured result, permissions, side effects and safe errors.

Eligible operations are public discovery and signed-in structured JSON work in
account/profile, events, applications, teams, project submissions, judging,
roles, settings, credits, outcomes, Meetup talk proposals, and platform
administration. Authentication/account linking, MCP-token management, account
deletion, public mutations, webhooks, queue/system consumers, integration
backfills/retries, Luma guest-list refreshes, CSV imports, email-delivery
controls, and raw binary transfer are not MCP tools. [mcp.md](mcp.md) defines the inventory and security boundary.

Session-authenticated token management remains REST-only:

| Operation | Method And Path | Notes |
| --- | --- | --- |
| List own MCP access tokens | `GET /api/account/mcp-tokens` | Paginated; omits hashes and full credentials. |
| Create MCP access token | `POST /api/account/mcp-tokens` | Returns the full credential once; fixed 30-day expiry and five-active-token cap. |
| Revoke MCP access token | `DELETE /api/account/mcp-tokens/:tokenId` | Owner-only and immediate. |

The MCP envelope is limited to 120 requests per manual credential or OAuth
user/client pair per 60 seconds in
addition to operation-specific limits. Each request reconstructs the current
actor and required-document acceptance from D1. Mutation attempts record the
authentication method, a safe manual-token or OAuth-client reference, tool
name, outcome, and timestamp without credentials, authorization codes, refresh
tokens, secrets, or arguments.

Testing:
- Unit: visibility rules for audit access.
- Integration: audit persistence and restricted reads.
- End-to-end: admin-only audit visibility.

## Cross-Domain Rules

- A user can have at most one `UserApplication` per event.
- A user can have at most one `TalkProposal` per Meetup.
- A user can have at most one active team membership per event.
- Non-admin `staff` and `judge` assignments remain distinct.
- A Hackathon must enable at least one judging stage: blind review, pitch review, or both.
- Hackathon `blindReviewCount` can be `0`, `1`, or `2`.
- Hackathon team formation is available only during `registration_open` and `submission_open`.
- Hackathon submission creation is available only during `submission_open`.
- Submission updates, submit, and withdraw remain available during `submission_open` and `judging_preparation` until the submission is locked for judging.
- A draft submission that is never submitted is treated as no submission for judging and dashboard purposes.
- In-person application commitment is required only when the event is configured with `inPersonEvent = true`.
- Withdrawal ends when submitted work is locked for judging.
- Removal from competition during or after judging uses `disqualified`.
- Event credits are separate from prizes and do not depend on winner announcement.
- Approved participants can claim at most one uploaded value from each event credit offer.
- Hackathon prize-eligible team membership freezes when submitted work is locked for judging.
- Event feedback submission is anonymous in product data and becomes available only after the event reaches `completed`.
- Each event type has a platform-defined feedback question set, and each feedback answer accepts either a `1..5` rating or an explicit `Not applicable` response.
- Blind judging excludes team identity even when the reviewing actor is also an admin.
- Pitch judging exposes project and team identity to the pitch panel.
- Blind assignment scores are normalized to the shared `1..5` scale by dividing weighted criterion totals by total criterion weight.
- Pitch scores use the shared `1..5` scale.
- Blind score is the average of completed blind-review assignments for the submission.
- Pitch score is the average of submitted pitch-review votes for the submission.
- When blind review and pitch review are both enabled, final score uses configurable blind and pitch weights that default to `70` and `30`.
- When only one judging stage is enabled, final score comes entirely from that stage.
- `shortlist` exists only for events that use both blind review and pitch review.
- `pitch` is the live finalist presentation stage that happens before post-pitch judge assignments are created and exposes one enabled presentation at a time.
- Pitch-only events send all eligible locked submissions directly to `pitch`.
- Shortlist leaderboard data remains a computed blind-view surface, while the saved shortlist order and any later final-deliberation reorder persist the admin-selected ranking order used by later judging and winner workflows.
- Granting platform-admin access also normalizes explicit `event_admin` assignment coverage across existing events.
- Event organizers can create events but see only events where they hold scoped access.
- Event admins are scoped to their assigned events. An organizer or event admin for one event can submit a participant application to another event where they do not hold event-admin access.

## Test Coverage Matrix

| Domain | Unit | Integration | Authenticated End-to-End |
| --- | --- | --- | --- |
| Session | Required | Required | Required |
| Legal | Required | Required | Not required |
| Platform documents | Required | Required | Required |
| Account | Required | Required | Required |
| Platform admins | Required | Required | Required |
| Events | Required | Required | Required for actor-facing admin and public flows |
| Event roles | Required | Required | Required |
| Event terms | Required | Required | Required where the flow is actor-facing |
| Feedback | Required | Required | Required |
| Applications | Required | Required | Required |
| Teams | Required | Required | Required |
| Team join requests | Required | Required | Required |
| Submissions | Required | Required | Required |
| Judging | Required | Required | Required |
| Shortlist | Required | Required | Required |
| Winners | Required | Required | Required for visibility transitions |
| Prize redemption | Required | Required | Required |
| Audit | Required | Required | Required for restricted admin access |
