<div align="center">

<picture>
  <source media="(prefers-color-scheme: dark)" srcset=".github/assets/lockup-dark.svg" />
  <source media="(prefers-color-scheme: light)" srcset=".github/assets/lockup-light.svg" />
  <img src=".github/assets/lockup-light.svg" alt="Codex Events" width="340" />
</picture>

<br />

**Self-hosted event platform for hackathons, meetups, and community builds.**<br />
*Applications, approvals, attendance, teams, blind judging, prizes, and photo galleries in one workspace on your own Cloudflare stack.*

<br />

<a href="https://codex-events.com">
  <img src=".github/assets/explore-live-demo.svg" alt="Explore live demo" height="44" />
</a>

<br /><br />

[Product Model](docs/domain-model.md) &middot; [Lifecycle](docs/lifecycle-and-state-machines.md) &middot; [Permissions](docs/permissions-matrix.md) &middot; [Stack](docs/tech-stack.md) &middot; [Operator Guide](OPERATOR.md) &middot; [Development](DEVELOPMENT.md)

</div>

<br />

Codex Events replaces scattered registration forms, review spreadsheets, judge sheets, and email threads with one shared workspace for recurring or parallel events. Participants keep one reusable account across every event they join, while each event brings its own schedule, registration rules, roles, and outcomes.

<br />

<picture>
  <source media="(prefers-color-scheme: dark)" srcset=".github/assets/how-it-works-dark.png" />
  <source media="(prefers-color-scheme: light)" srcset=".github/assets/how-it-works-light.png" />
  <img src=".github/assets/how-it-works-light.png" alt="How Codex Events works: Set up, Review and arrive, Build and judge, Publish and share" width="100%" />
</picture>

<br /><br />

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" type="image/webp" srcset=".github/assets/web-dark.webp" />
    <source media="(prefers-color-scheme: dark)" srcset=".github/assets/web-dark.gif" />
    <source media="(prefers-color-scheme: light)" type="image/webp" srcset=".github/assets/web-light.webp" />
    <img src=".github/assets/web-light.gif" alt="Codex Events live platform tour: event discovery timeline, hackathon winners showcase, agenda, and event photo gallery" width="100%" />
  </picture>
  <br />
  <sub>Live public showcase from <a href="https://codex-events.com">codex-events.com</a>: event timeline, hackathon winners and prizes, agenda, and photo galleries in Light and Dark mode.</sub>
</p>

---

## Three event types, one platform

Every event shares the same reusable accounts, applications, staged approvals, attendance check-in, credits, galleries, and feedback. Meetups and builds stop there; hackathons add teams, submissions, judging, and prizes on top.

<table>
  <tr>
    <td width="33%" valign="top">
      <strong>Hackathon</strong><br />
      Full competition workflow.<br /><br />
      Apply &rarr; form a team &rarr; submit and lock a project &rarr; blind and live-pitch judging &rarr; shortlist &rarr; winners, prizes, and public showcase.
    </td>
    <td width="33%" valign="top">
      <strong>Meetup</strong><br />
      Community gathering.<br /><br />
      Apply &rarr; get approved &rarr; optional private call for talks &rarr; check in and attend.
    </td>
    <td width="33%" valign="top">
      <strong>Build</strong><br />
      Hands-on build day.<br /><br />
      Apply &rarr; get approved &rarr; check in &rarr; follow guided arrival, challenges, and credits.
    </td>
  </tr>
</table>

---

## Role-based workspaces

Each actor sees only the navigation, tabs, and actions their role allows. Platform admins, event admins, staff, judges, and participants work in the same application without exposing internal tools to guests.

<table>
  <tr>
    <td width="50%" valign="top">
      <picture>
        <source media="(prefers-color-scheme: dark)" srcset=".github/assets/role-participant-dark.webp" />
        <source media="(prefers-color-scheme: light)" srcset=".github/assets/role-participant-light.webp" />
        <img src=".github/assets/role-participant-light.webp" alt="Participant workspace showing team management and locked project submission" width="100%" />
      </picture>
      <br />
      <strong>Participant workspace</strong><br />
      <sub>Manage team members, join requests, project submissions, challenges, credits, and certificates.</sub>
    </td>
    <td width="50%" valign="top">
      <picture>
        <source media="(prefers-color-scheme: dark)" srcset=".github/assets/role-judging-dark.webp" />
        <source media="(prefers-color-scheme: light)" srcset=".github/assets/role-judging-light.webp" />
        <img src=".github/assets/role-judging-light.webp" alt="Judge workspace showing blind review queue and anonymized assignments" width="100%" />
      </picture>
      <br />
      <strong>Judging workspace</strong><br />
      <sub>Score anonymized submissions during blind review and return for live finalist pitch voting.</sub>
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <picture>
        <source media="(prefers-color-scheme: dark)" srcset=".github/assets/role-builder-dark.webp" />
        <source media="(prefers-color-scheme: light)" srcset=".github/assets/role-builder-light.webp" />
        <img src=".github/assets/role-builder-light.webp" alt="Event builder showing five-step setup wizard and Markdown description editor" width="100%" />
      </picture>
      <br />
      <strong>Event builder</strong><br />
      <sub>Configure event type, slug, schedule, floor plans, registration fields, tracks, credits, and terms.</sub>
    </td>
    <td width="50%" valign="top">
      <picture>
        <source media="(prefers-color-scheme: dark)" srcset=".github/assets/role-operations-dark.webp" />
        <source media="(prefers-color-scheme: light)" srcset=".github/assets/role-operations-light.webp" />
        <img src=".github/assets/role-operations-light.webp" alt="Event admin operations panel showing submission counts and lifecycle actions" width="100%" />
      </picture>
      <br />
      <strong>Event admin operations</strong><br />
      <sub>Advance event stages, monitor drafts and submissions, run judging, and manage prizes from one bar.</sub>
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <picture>
        <source media="(prefers-color-scheme: dark)" srcset=".github/assets/role-staff-dark.webp" />
        <source media="(prefers-color-scheme: light)" srcset=".github/assets/role-staff-light.webp" />
        <img src=".github/assets/role-staff-light.webp" alt="Staff participant list showing review counts, approved guests, and entrance check-in" width="100%" />
      </picture>
      <br />
      <strong>Staff review and check-in</strong><br />
      <sub>Review incoming applications, stage decisions in batches, and check guests in at the door.</sub>
    </td>
    <td width="50%" valign="top">
      <picture>
        <source media="(prefers-color-scheme: dark)" srcset=".github/assets/role-platform-admin-dark.webp" />
        <source media="(prefers-color-scheme: light)" srcset=".github/assets/role-platform-admin-light.webp" />
        <img src=".github/assets/role-platform-admin-light.webp" alt="Platform admin dashboard showing active, upcoming, and past events across the platform" width="100%" />
      </picture>
      <br />
      <strong>Platform admin console</strong><br />
      <sub>Run multiple events in parallel, assign event organizers and platform admins, and manage legal pages.</sub>
    </td>
  </tr>
</table>

---

## What you get

### Included in every event

- <img src=".github/assets/features/accounts.svg" width="15" height="15" alt="" /> **Reusable accounts.** Participants register once and keep their profile, linked sign-in identities, and attendance history across every event they join.
- <img src=".github/assets/features/applications.svg" width="15" height="15" alt="" /> **Applications, staged approvals, and Meetup talk calls.** Set registration windows, custom application fields, required profile fields, and event-specific terms. Stage approve or reject decisions (or use auto-approval) with queued decision emails, and optionally collect private Meetup talk proposals for staff review.
- <img src=".github/assets/features/checkin.svg" width="15" height="15" alt="" /> **Entrance check-in, guided arrival, and Luma sync.** Gate venue addresses and Discord links to approved guests, check participants in at the door, and optionally guide confirmed guests through check-in, a short organizer questionnaire, and event activities. Connect Luma per event to verify guests, confirm registrations from the guest list, and sync check-ins.
- <img src=".github/assets/features/program.svg" width="15" height="15" alt="" /> **Event builder, programs, and challenges.** Build event schedules, room agendas, floor plans, Q&A boards, and practical challenge decks with instructions and links that confirmed participants can read before and during the event.
- <img src=".github/assets/features/credits.svg" width="15" height="15" alt="" /> **Event credits.** Upload inventory for API or tooling credits and let approved participants claim codes directly inside their event workspace.
- <img src=".github/assets/features/gallery.svg" width="15" height="15" alt="" /> **Photo galleries, certificates, and feedback.** Share a private event gallery, let checked-in participants upload their own photos, publish selected photos to the public event page, issue attendance or award certificates, and collect anonymous post-event feedback.
- <img src=".github/assets/features/roles.svg" width="15" height="15" alt="" /> **Explicit roles and audit trail.** Platform admins, event organizers, event admins, staff, and judges have separate scoped permissions with an audit log of administrative actions.
- <img src=".github/assets/features/mcp.svg" width="15" height="15" alt="" /> **Built-in MCP server.** Connect compatible AI clients over Streamable HTTP using Auth0 OAuth or optional 30-day bearer tokens, with the exact same permissions and event rules as the web app.

### Added for hackathons

- <img src=".github/assets/features/teams.svg" width="15" height="15" alt="" /> **Team formation.** Support solo or team entries, open-team join requests, team admins, and per-event team size limits.
- <img src=".github/assets/features/submissions.svg" width="15" height="15" alt="" /> **Structured submissions.** Manage submission windows, tracks, project summaries, repository and demo links, drafts, submission locking, withdrawal, and disqualification.
- <img src=".github/assets/features/judging.svg" width="15" height="15" alt="" /> **Blind and live-pitch judging.** Run configurable blind review (0 to 2 reviewers per project), weighted scoring rubrics, skipped-review redistribution, saved shortlists, finalist cutoffs, and live-pitch voting.
- <img src=".github/assets/features/trophy.svg" width="15" height="15" alt="" /> **Winners, prizes, and public showcases.** Announce winners, freeze prize eligibility, send winner notices, track prize redemptions against accepted winner terms, and publish a public showcase of winning and opt-in projects.

---

## How it runs

Codex Events runs on your own Cloudflare account and Auth0 tenant. Auth0 handles sign-in and linked identities, while all authorization data (platform roles, event roles, team roles, application state, judging assignments, prize eligibility, and history) lives in your own D1 database.

<br />

<picture>
  <source media="(prefers-color-scheme: dark)" srcset=".github/assets/operating-stack-dark.png" />
  <source media="(prefers-color-scheme: light)" srcset=".github/assets/operating-stack-light.png" />
  <img src=".github/assets/operating-stack-light.png" alt="Codex Events operating stack: Nuxt on Cloudflare Workers, D1, R2, Images, Queues, Cron, Email Service, Auth0, optional Luma, and MCP" width="100%" />
</picture>

<br /><br />

| Layer | Role |
| --- | --- |
| **Cloudflare Workers** | Application hosting and server-side execution. |
| **Cloudflare D1** | Primary relational database for events, roles, and competition state. |
| **Cloudflare R2** | Storage for profile icons, event imagery, and photo galleries. |
| **Cloudflare Images bindings** | Protected preview and display image transformations. |
| **Cloudflare Queues** | Async delivery for transactional emails, media cleanup, and Luma sync. |
| **Cloudflare Email Service** | Outbound decision, announcement, and winner emails. |
| **Cloudflare Cron Triggers** | Scheduled maintenance and background jobs. |
| **Auth0** | User authentication and linked identity resolution. |
| **Luma** | Optional event guest verification, guest-list confirmation, and check-in webhooks. |

### Built-in deployment automation

The repository includes checked-in scripts and GitHub workflows for ongoing operations:

- Auth0 setup for app URLs, branding, custom domains, Actions, and account-linking callbacks.
- First platform-admin bootstrap and deployment-owned legal setup.
- Event-scoped Luma webhook configuration directly from event settings.
- Cloudflare D1, R2, queue, secret, migration, and Worker deployment scripts driven by environment variables (local bindings live in [`wrangler.jsonc`](wrangler.jsonc)).
- GitHub Release workflow for repeatable production deployments.

### Connect an AI client via MCP

Point any compatible MCP client to `https://<BASE_DOMAIN>/mcp` over Streamable HTTP. Auth0 automatically registers clients that publish a valid HTTPS Client ID Metadata Document (CIMD); sign in and approve access, or use a named 30-day bearer token with clients that accept one.

Clients receive 14 workspace tools. Start with `discover_actions` to inspect what the signed-in user is allowed to do; every tool call checks the same roles and event rules as the web UI. See [MCP client setup](OPERATOR.md#mcp-client-setup) and the [MCP contract](docs/mcp.md#remote-mcp-server).

---

## Where it fits

Codex Events works best when your team wants to:

- run recurring or parallel hackathons, meetups, and build events from one platform;
- review and approve participants before granting access to the event workspace, venue address, or credits;
- run hackathons with teams, blind and live-pitch judging, and tracked prize redemptions without gluing separate tools together;
- keep platform-admin, event-admin, staff, judge, participant, and winner permissions separate and auditable;
- self-host on Cloudflare and Auth0 with your own domains and release pipeline.

It is probably more than you need if you only want a single static RSVP page.

## What you bring

Plan for:

- a Cloudflare account on a Workers Paid plan with Workers, D1, R2, Images, Queues, Cron Triggers, DNS, Email Sending, and API tokens;
- an Auth0 tenant with a Regular Web Application for the platform;
- an onboarded Cloudflare Email Service sending domain and verified sender address;
- a production domain (and an optional test domain);
- optional event-scoped Luma API access when events use Luma guest sync or attendance webhooks;
- deployment-owned legal controller details, support and privacy contact addresses, and current Privacy Policy and Platform Terms content;
- people to manage platform admins, event admins, judges, staff, and releases.

> [!IMPORTANT]
> Before launch, configure your legal settings and publish current Privacy Policy and Platform Terms from Platform Settings or the legal setup tool. Public legal pages and new account registration require those documents to be published.

Production setup, environment overrides, test environments, and tuning live in [`OPERATOR.md`](OPERATOR.md). Environment variable examples are in [`.env.example`](.env.example).

---

## Documentation

Full product specifications and engineering docs live in [`docs/`](docs/README.md):

| Document | Purpose |
| --- | --- |
| [`docs/domain-model.md`](docs/domain-model.md) | Entities, relationships, permissions, and business rules. |
| [`docs/lifecycle-and-state-machines.md`](docs/lifecycle-and-state-machines.md) | Event, application, team, submission, judging, winner, and redemption states. |
| [`docs/permissions-matrix.md`](docs/permissions-matrix.md) | Actor permissions, visibility rules, and state-based action checks. |
| [`docs/schema-outline.md`](docs/schema-outline.md) | Database tables, enums, constraints, and key relationships. |
| [`docs/api-surface.md`](docs/api-surface.md) | Backend API domains, endpoints, and validation contracts. |
| [`docs/mcp.md`](docs/mcp.md) | MCP OAuth and token auth, eligible operations, security, and auditing. |
| [`docs/tech-stack.md`](docs/tech-stack.md) | Application stack and Cloudflare infrastructure design. |
| [`docs/testing-strategy.md`](docs/testing-strategy.md) | Validation layers and isolated end-to-end test setup. |

For self-hosting and operations, read [`OPERATOR.md`](OPERATOR.md). For local development, test suites, and release workflows, read [`DEVELOPMENT.md`](DEVELOPMENT.md).
