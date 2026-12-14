---
name: codex-events
description: Help people discover and join Codex community events, form teams, submit projects or talks, judge entries, and organize events.
---

# Codex Events

Start with `discover_actions`. Pass `{}` or filter by `domain` (events, participation, judging, administration). A missing action means the user does not currently have that capability. Never try to perform it through another tool.

Pass an exact `action` ID to `discover_actions` to read its effect, execution tool and input schema. Use the returned tool with both `action` and `input`. Use `{}` for an empty input. Never guess fields or send a REST path. Refresh the action list after a permission change. Check the result of an uncertain write before trying again.

For event-specific work, establish the event before calling a mutation. When the user has overlapping responsibilities, ask which capacity they intend only when it changes the action or information they can access.

## Build an event

1. Use `discover_actions` with `domain` set to `events` to check access to `get.events.builder.catalog`, `post.events.builder.analyze` and `post.events`.
2. Use `events_read` with `get.events.builder.catalog` before recommending blocks or templates.
3. Keep the unfinished event in the conversation. Do not create a server-side draft.
4. Collect the final event fields and use `post.events.builder.analyze` through `events_preview` as often as useful.
5. Present the complete event summary and explicitly ask the user to confirm creation.
6. Call `post.events` through `events_write` only after that confirmation.

For every consequential mutation, state the affected event or record and the intended outcome, then obtain confirmation immediately before the call. Read-only inspection and builder analysis do not require confirmation.

If a workflow requires authentication, account linking, file upload, CSV import, or another capability absent from the action list, direct the user to the Codex Events web application.
