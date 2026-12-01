---
change_id: run-workflow-actions-page
title: "Running a workflow has its own Actions page, apart from broadcasts"
status: archived
roadmap_item: null
branch: claude/project-thread-u77r4x
created: 2026-12-01
updated: 2026-12-01
archived_at: 2026-12-01
---

## Intent
Running a workflow in the watched projects is its own destination, "Actions", listed in the sidebar right under
Broadcast. The Actions page has a "Run" tab with the workflow form (title, workflow, typed inputs, projects) and a
"Runs" tab with every workflow run sent so far; each run opens on `/actions/<id>` with its workflow, inputs and each
project's dispatch and run state. The Broadcast page loses its "Kind" switch: it writes and lists messages only. The
data model stays as it is (a workflow run is still a broadcast of the kind `workflow`), so every run sent before keeps
working, and an old `/broadcast/<id>` link of a workflow run lands on its Actions page.

## Context
The owner, 2026-12-01: take "Run workflow" out of Broadcast as its own tab under Broadcast, a custom solution that is
not mixed with broadcasts, for example as an action; the view will be refined later, for now just move it. The mode
came with WD-1..WD-3 (archived `context/foundation/archive/2026-11-30-roadmap-3.md`, issue #180).

Seen on the owner's screenshot: a workflow file `zz-ghcr-probe.yml` in one watched project is listed as "Not offered,
its file could not be read or parsed". That is the form's honest answer for a file COCKPIT cannot parse; noted, not
changed here (the file is in a watched project, not in COCKPIT).

## Constraints
- Owns: `app/(app)/actions/**` (new), `app/(app)/broadcast/**`, `src/broadcast/{broadcast-form,broadcast-detail,
  broadcast-path,send-from-panel}.ts(x)`, `src/workflow-run/**` (new), `src/shell/{navigation.ts,app-sidebar.tsx}`,
  `src/scheduled/build-scheduled-rows.ts`, `src/mcp/broadcast-tool.ts` (link only), `messages/{en,pl}.ts`,
  `tests/{shell,broadcast}/**`, `e2e/{broadcast-workflow,polish,broadcast}.spec.ts`.
- Layout: the Actions page uses the same `PageLayout`, `PageTabs` (`?tab=new|runs`), `SectionCard` and theme `List`
  rows as Broadcast; no new UI primitive. The run detail page is the broadcast detail page's shared component
  (`BroadcastDetail`), with crumbs back to Actions.
- No change to the database, the forge writes (NFR-7) or the MCP tools' behaviour.
- Tests: navigation order; the path of a broadcast by kind; e2e: the sidebar opens Actions, the run form sends and
  lands on `/actions/<id>`, the runs list shows it, Broadcast shows no kind switch and no workflow run, an old
  `/broadcast/<id>` link redirects, 390 px touch targets and no sideways scroll; Polish copy on the new routes.

## Notes
- Frame skipped: the owner named the outcome and asked only to move the mode.
- Archived 2026-12-01: running a workflow is its own Actions page under Broadcast, with its own runs list; Broadcast keeps messages only.
