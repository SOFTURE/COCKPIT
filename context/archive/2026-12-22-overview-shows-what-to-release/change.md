---
change_id: overview-shows-what-to-release
title: "What to release, on the overview, over MCP and in the terminal"
status: archived
roadmap_item: RF-3
created: 2026-12-22
updated: 2026-12-22
archived_at: 2026-12-22
---

## Intent
The Projects page, MCP and the CLI show what waits for a release and since when, with a "To release" view.

## Context
> ### RF-3: What to release, on the overview, over MCP and in the terminal
> - **Change ID:** `overview-shows-what-to-release`
> - **Status:** ready
> - **Outcome:** the Projects page says for each project how many changes wait for a release and for how many days, marks the
>   ones worth releasing and lists them under "To release"; `get_overview`, `get_project` and the CLI answer the same values.
> - **Prerequisites:** RF-2; #370 on master
> - **Standard (shared components only):** the row stays `FoldListRow` with `CompactBadges`; the tabs are `PageTabs` with
>   `TabPanel`; the group sections stay `ProjectGroupSections`; the empty view is `EmptyState`; tones come from the theme's
>   `ResultBadge` through `src/status/state-colors.ts`. No new row, badge or tab look, no raw colour. A gap in the theme is
>   filed in SOFTURE/AI, never worked around here.
> - **Layout spec:**
>   - tabs under the page header and above the last-scan line: "All" (count = projects) and "To release" (count = projects
>     with `releaseDue`), the shown tab in the address (`?view=release`); an unknown `view` falls back to All;
>   - "To release" keeps the owner's project groups and leaves out empty groups; inside a group the longest-waiting project
>     comes first; with none due it shows `EmptyState` with one sentence that says nothing needs a release;
>   - closed row, one note line under the name, in the place of #370's line: "N changes wait for a release for X days"
>     (in both message dictionaries, with correct plural forms); "at least N" for a lower bound; no line with
>     0 changes, for an auto-deployed project or without a release;
>   - the release badge among the row's badges: warning tone "To release" when due (so `CompactBadges` shows it in full),
>     otherwise its present look; an auto-deployed project shows a muted "auto-deploy" badge; state by word and tone, never
>     colour alone;
>   - opened row, in the details table right after "release": last deploy (time and result), unreleased (pull requests,
>     roadmap items), unreleased packages (`name released → current`, one per line), and why it is worth releasing when due;
>     an unknown fact says "unknown";
>   - 390 px and 1280 px, light and dark: no horizontal scroll, the note wraps under the name and never pushes the status
>     column, tabs meet the 44 px touch target on a phone, long package names break inside their cell.
> - **MCP contract (`get_overview`, `get_project`):** additive only, on each project: `release.lastDeployAt` (ISO time or
>   null) beside the present `release` fields; `unreleased` (null when unknown or without a release) with `prs`, `items`,
>   `packages` (`name`, `released`, `current`) and the lower-bound flag; `autoDeploy`; `releaseDue`; `releaseDueReasons`. A
>   project without a release keeps `release: null`. The tool descriptions name the new fields, and the served tool contract
>   changes with them.
> - **Touches (estimate):** `app/(app)/projects/(list)/page.tsx`, `src/overview/overview-row.tsx`,
>   `describe-overview-row.ts`, `describe-overview-badges.ts`, `src/mcp/answers.ts`, `cli/answer-schemas.ts`,
>   `cli/render-views.ts`, `messages/en.ts`, `messages/pl.ts`, `tests/overview/**`, `tests/mcp/**`, `e2e/overview.spec.ts`,
>   `e2e/mcp.spec.ts`, `e2e/cli.spec.ts`.
> - **Size:** M
> - **Unknowns:**
>   - Does the published CLI, which may be older than the server, accept the new fields? (owner: research; blocks: no)
> - **Risk:** the row is already dense; one line and one badge replace what is there instead of adding to it.
> - **Tests:**
>   - unit: the note's text for 0, 1, 2, 5 and 22 changes and for 1 and 7 days in both languages, the lower bound, each badge
>     state, and every details row with known and unknown values;
>   - unit: `toProjectAnswer` for due, not due, auto-deploy, no release and unknown; every earlier field unchanged;
>   - e2e (`overview.spec.ts`, fake forge with one due, one fresh, one auto-deployed and one never-released project): the
>     line, the badge and the details per project; the "To release" tab holds only the due one with count 1; reload keeps
>     the tab; an unknown `view` shows All; keyboard reaches the tabs; the empty view when none is due;
>   - e2e, inbox: a project due for a release adds no inbox entry and does not change the sidebar's count;
>   - e2e parity: `get_overview`, `get_project` and the CLI's `--json` give the values the screen shows for the same scan;
>   - e2e layout at 390 and 1280 px with the shared helpers (`expect-layout.ts`, `expect-touch-target.ts`,
>     `expect-fold-list-row.ts`), polling before lists are read (L-001 and the e2e read-wait rule); stable on repeated runs;
>   - evidence: All, To release, an opened due row and the empty view, 390 and 1280, light and dark (`softure-evidence`).
> - **Baseline:** the row shows only "released" or "no release"; after: the e2e above and the before/after evidence.
> - **PRD refs:** F-3, FR-7, FR-13, FR-15, NFR-1, NFR-3, NFR-4
> - **Input:** context/changes/overview-shows-what-to-release/change.md

The readings that bind this item are in `context/foundation/roadmap.md`, `## Order` ("#370" and "Decisions (auto)").

Findings from recording the roadmap (master 83ce40a, 2026-12-22; #370 was not merged yet):
- `app/(app)/projects/(list)/page.tsx` renders `ProjectGroupSections` over `OverviewRow`; it has no tabs yet.
  `app/(app)/inbox/page.tsx` shows the pattern: `PageTabs` with counters, the shown tab in the address.
- `src/overview/overview-row.tsx`: `notes` are the lines under the name, `getOverviewBadgeItems` the badges,
  `buildOverviewDetails` the opened table. `CompactBadges` shows warning and danger in full and folds the rest.
- `src/mcp/answers.ts` `toProjectAnswer` feeds both `get_overview` and `get_project`; `cli/answer-schemas.ts` parses the
  same answer in the terminal.
- `src/adapters/deploy/deploys-list.tsx` already words a merged count since a release; both screens must agree.

## Constraints
- Owned files: app/(app)/projects/(list)/page.tsx, src/overview/**, src/mcp/answers.ts, cli/**, messages/en.ts, messages/pl.ts.
- #370 (`inbox-release-status`) touches the same area: merge the main branch in and read its result first.
- Watched repositories are only read; no new forge permission; examples and fixtures are fictional.
- A gap in a SOFTURE package or in the skills is filed as an issue, never worked around.
- No release or deploy from this change.

## Notes
- `frame` skipped: the owner set the outcome and the layout in the roadmap item.

Archived 2026-12-22: Projects, MCP and the terminal say what waits for a release and since when, and Projects lists the due ones.

## Roadmap handoff
- **Status:** done_code (waiting: release)
- **Done:** Projects says how many changes wait for a release and for how long, with a "To release" tab; `get_overview`, `get_project` and the CLI answer the same values (`release.lastDeployAt`, `unreleased`, `autoDeploy`, `releaseDue`, `releaseDueReasons`)
