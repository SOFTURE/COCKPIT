---
project: "COCKPIT"
roadmap: plan-board
version: 1
status: ready
prd_version: 6
updated: 2026-12-02
---

# Roadmap plan-board: the owner plans what every project builds next on one board

> Run-wide orders, read by orchestrators (not parsed):
> - Push main branch: no
> - Archive roadmap: at the end, before the release; PL-5 is carried to `roadmaps/roadmap-later.md` when SOFTURE/AI#1631
>   has not shipped by then
> - Release: ordered by the owner on 2026-12-02 12:15Z in the project chat ("deploy at the end", translated): one release
>   and one deploy after PL-1..PL-4 are merged and master CI is green, after the integration and e2e pass over the
>   whole batch (the owner's standing release rule)
> - Parallelism: up to 2 at once (lanes below)
> - Owner at the keyboard: none
> - Source: the owner's feedback of 2026-12-02 (F-1, F-2 below), not a PRD revision; FR-10 (project page: roadmap and
>   owner items) and FR-5 (an answer becomes one labelled issue) cover the parts it builds on

## At a glance

| ID | Change | Outcome | Depends on | Mode | Status |
| --- | --- | --- | --- | --- | --- |
| **PL-1** | `plan-board-shows-roadmap-items` | a Board tab ("Tablica") shows every open roadmap item of every watched project on one board, in columns by where the item stands, grouped under its roadmap | — | autonomous | done_code (2026-12-02; waiting: release) |
| **PL-2** | `plan-board-owner-picks-next` | the owner moves items from Backlog to "Next" and orders them there; the pick is kept in COCKPIT and shared by the team | PL-1 | autonomous | done_code (2026-12-02; waiting: release) |
| **PL-3** | `plan-board-sends-picks-to-projects` | one "Send to work" button turns every item in "Next" into its project's cockpit issue and wakes the project | PL-2 | autonomous | done_code (2026-12-02; waiting: release) |
| **PL-4** | `plan-board-in-mcp` | an assistant reads the same board over MCP, column by column | PL-1 | autonomous | done_code (2026-12-02; waiting: release) |
| **PL-5** | `plan-board-drag-between-columns` | the owner drags an item between Backlog and "Next" instead of using its menu | PL-2 | autonomous | blocked (SOFTURE/AI#1631: theme-notion's Board has no grouped, folding column sections) |

## Order

**Feedback points (no new PRD FR):**
- F-1 (owner, 2026-12-02 12:15Z, translated): "I'd like a kanban to juggle the roadmaps of each project. Prepare another
  tab, name it fittingly, with a kanban where the roadmaps sit in their states, and on that basis I will decide what we
  build next across our projects. Prepare an initial idea and we will bounce it further. At the end, deploy."
- F-2 (owner, 2026-12-02 12:17Z, translated): "A roadmap is the main item, its items are sub-tasks; I move the tasks of
  all projects into the right columns, and a button like 'send to work' makes COCKPIT create and ping those items for
  realisation in their projects."

**What COCKPIT already has (master ac9e969, 2026-12-02).**
- Every project's stored state (`context/state.json`, read by the scan; `src/state/state-schema.ts`) carries the active
  roadmap with items, status and stage, and the queued roadmaps with items and status (no stage, no prerequisites).
- `summarizeRoadmaps` (`src/roadmap/summarize-roadmap.ts`) and `groupStatus` / `isOpenItemStatus`
  (`src/roadmap/build-roadmap-view.ts`, `promote-roadmap.ts`) already classify items; MCP `list_roadmaps` uses them
  (`src/mcp/roadmap-reads.ts`).
- Promote of a queued roadmap or of one open item: one labelled cockpit issue with a marker, idempotent (an open issue
  with the same marker is returned, not duplicated), then the project's routines are fired
  (`src/roadmap/promote-and-wake.ts`, `promote-roadmap.ts`, `promotion-marker.ts`); the roadmap page's form is
  `src/roadmap/promote-form.tsx` over the shared `ConfirmIssueForm` (`src/shell/confirm-issue-form.tsx`).
- Live data at shaping (MCP `list_roadmaps`, scan 12:01Z): no watched project has an active roadmap; 9 queued roadmaps
  in 6 projects, about 57 open items, most of them in `later` roadmaps and blocked.
- Shared UI: `PageLayout`, `PageTabs` / `TabPanel` (the one tab pattern), `FoldListRow`, `SectionCard`,
  `DetailsDialog`, project groups and the project picker (`src/projects/*`, `src/shell/project-picker.tsx`).
  theme-notion 0.45.0 has `SortableList` (reorder inside one list) but no board part: filed SOFTURE/AI#1607.

**Framing.** Optimising for: the owner sees every project's open work in one place and turns a choice into work in
the projects with one press. First proof: PL-1, the board read-only, on live data. Main risk: a board too full to read
(about 57 open items, most in `later`); answered by folding each roadmap group and by project-group filters. Depth:
no new model of work; the board reads the stored states and the open promotion issues, stores only the owner's pick,
and sends through the existing promote path (one issue per item), so the projects' own rules (one item, one thread)
hold.

**The board (binding for every item).**
- Name: tab **Board** in English, **Tablica** in Polish (the owner's word, 2026-12-02 13:01Z), at `/plan`, sidebar key
  `plan`, icon `SquareKanban`, placed right after Inbox. Code keeps the `plan` name (`src/plan/**`, the `plan` copy block).
- A card is one roadmap item (a sub-task); its parent is the roadmap. In each column the cards are grouped under a
  roadmap header (project name · roadmap title, `done/total`, a kind chip: active, queued or put off for a `later`
  roadmap, and a link to the roadmap page). A header folds its cards (the `FoldListRow` pattern); in Backlog the
  groups start folded, elsewhere open.
- Columns, left to right, and where an item lands (a pure function `placePlanItem`, unit-tested on every status):
  1. **Backlog**: an open item of a queued roadmap with no open promotion and no pick.
  2. **Next**: an item the owner picked (PL-2); ordered by the owner. The only column besides Backlog the
     owner moves cards in; until PL-2 it shows an empty state that says what it is for.
  3. **Sent**: an item with an open promotion issue for it or its whole roadmap, or an open item of the
     active roadmap that has not started (`ready`, `proposed`, `blocked`). Shows the issue link.
  4. **In progress**: `in_progress` or `ready_to_merge`, with the stage as a chip.
  5. **Done**: `done`, and `done_code` with a "waits for deploy" chip; only items of roadmaps the state
     still lists (an archived roadmap leaves the board).
  Items `carried …` or `dropped …` are not shown. A `blocked` item keeps its column and shows a `warning` chip with
  the reason in the card's details.
- A card: the item ID (bold, the `ItemIdColumns` pattern), its outcome (two lines, then cut, full text in the
  details), chips only when set (size, stage, blocked, waits for deploy), and a details dialog (`DetailsDialog`) with
  the full outcome, status, prerequisites and a link to the item on the roadmap page.
- Filters: the project-group picker the other lists use; the choice is in the address. A column header shows its count.
- Layout at 1280 px and wider: five equal columns side by side, each a `SectionCard`-styled column with its heading
  and count; the page scrolls, never a column on its own; no sideways page scroll. Below 1280 px (390 px included):
  the shared `PageTabs`, one tab per column with its count, the shown column in the address (`?column=`), default
  Next when it holds cards, else Backlog; cards full width, touch targets as elsewhere.
- Copy in both dictionaries (`messages/en.ts`, `messages/pl.ts`, a `plan` block). Theme tokens only. No new component
  where the theme or COCKPIT has one; every UI fix found on the way is a shared component applied app-wide (a separate
  roadmap item, never a wider PR). Evidence per UI item: screenshots at 1280 and 390 px, light and dark, stored with
  `softure-evidence`, never in git.

**Test rule (every item).** Each item names its tests below: unit tests for every pure function (exact values, empty,
boundary and failure cases), view tests where the repo has them, and e2e specs against the fake forge
(`e2e/fake-forge.ts`, `e2e/fixtures.ts`) with fixture projects that cover every column; e2e uses the shared helpers
(`expectLayout`, `expectNoSidewaysScroll`, `sendAnswer`/form helpers, `toPass` for order checks; memory
`cockpit-e2e-helpers`). A test that fails once and passes on a rerun is a bug fixed in the same thread. Every CI job
(`gates`, `e2e`, `deploy-dry-run`, `cli-package`, `context-doctor`) green before the merge; master CI green after it.

**Sizes:** S is a change to one surface over data that exists; M adds a data path, a migration, a write or a new
page with its tests.

### Decisions (auto)
- Tab name → "Tablica" / "Board" (the owner's answer, 2026-12-02 13:01Z, replaces the first pick "Plan").
- Items of a `later` (put off) roadmap → shown in Backlog like any queued item, their group folded, and picked and sent
  to work like the others (the owner's answer, 2026-12-02 13:01Z).
- No history of archived roadmaps in Done; no cross-project priority field (the owner orders Next by hand); no "put
  off" or "drop" action (the owner's answers, 2026-12-02 13:01Z).
- Cards → items, under their roadmap (F-2), not whole roadmaps (F-1's first idea).
- Owner-movable columns → only Backlog and Next; Sent, In progress and Done follow the projects (COCKPIT never writes
  a status into a watched repository: AGENTS.md, two writes only).
- One cockpit issue per sent item, through the existing item promote → each project starts one thread per item, as its
  rules require; an item already sent returns its open issue instead of a second one.
- Moving without drag first (a "Move to…" menu, PL-2), drag across columns when the theme ships it (PL-5) → no local
  dnd-kit wiring (SOFTURE packages first).
- The pick is shared by everyone signed in (FR-16), not per person.

### Starting point
- Navigation `src/shell/navigation.ts`, sidebar `src/shell/app-sidebar.tsx`, pages under `app/(app)/` (a list page
  like `app/(app)/deploys/page.tsx` with `loading.tsx`).
- Roadmap reads `src/roadmap/*`, MCP `src/mcp/roadmap-reads.ts`, `src/mcp/cockpit-server.ts`, `src/mcp/tool-catalog.ts`.
- Overview and stored states `src/overview/load-overview.ts`, `build-overview.ts`.
- Forge `src/forge/client.ts` (`listCockpitIssues`), `src/forge/read-cache.ts`.
- Migrations `modules/projects/migrations`, last `0020`.

### Lanes
| Lane | Chain | Owns | Note |
| --- | --- | --- | --- |
| A | PL-1 → PL-2 → PL-3 → PL-5 | `src/plan/**` (new), `app/(app)/plan/**` (new), `src/shell/navigation.ts`, `src/shell/app-sidebar.tsx`, the next migration, `modules/projects/*` (picks), `e2e/plan*.spec.ts`, `e2e/fake-forge.ts`, `e2e/fixtures.ts` | serial: each builds on the board before it |
| B | PL-1 → PL-4 | `src/mcp/plan-reads.ts` (new), `src/mcp/cockpit-server.ts`, `src/mcp/tool-catalog.ts`, `tests/mcp/**` | after PL-1; parallel with PL-2 and PL-3 |

`messages/en.ts` and `messages/pl.ts` are shared: each item adds its own keys inside the `plan` block (PL-4 inside the
MCP tool copy).

### Slices
| Slice | Items | Size |
| --- | --- | --- |
| **1. The board, read-only** | PL-1 | 1 M |
| 2. The owner picks and sends | PL-2, PL-3 | 2 M |
| 3. The board for an assistant | PL-4 | 1 S |
| 4. Drag between columns | PL-5 | 1 S |

Declined by the owner (2026-12-02 13:01Z): the history of archived roadmaps in Done; putting an item off or dropping it
from the board; a priority across projects beyond the owner's own order in Next. Still deferred (needs the owner): WIP
limits per column.

## Items

### PL-1: The board shows every open roadmap item
- **Change ID:** `plan-board-shows-roadmap-items`
- **Status:** done_code (2026-12-02; waiting: release)
- **Outcome:** a Board tab ("Tablica", right after Inbox) shows every item of every watched project's active and queued roadmaps
  on one board with the five columns above, placed by `placePlanItem` from the stored state and the project's open
  promotion issues; Next shows its empty state. Cards are grouped under their roadmap header, foldable; the
  project-group filter works; the layout follows "The board" at 1280 and 390 px. A project whose state does not read
  shows no cards and one quiet line naming it.
- **Prerequisites:** —
- **Touches (estimate):** `src/plan/place-plan-item.ts`, `src/plan/build-plan-board.ts`, `src/plan/load-plan-board.ts`,
  `src/plan/plan-board.tsx` (new), `app/(app)/plan/page.tsx`, `loading.tsx`, `src/shell/navigation.ts`,
  `src/shell/app-sidebar.tsx`, `messages/en.ts`, `messages/pl.ts`, `tests/plan/*.test.ts`, `e2e/plan.spec.ts`,
  `e2e/fake-forge.ts`, `e2e/fixtures.ts`.
- **Size:** M
- **Tests:** unit: `placePlanItem` for every status (`proposed`, `ready`, `blocked (…)`, `in_progress (…)`,
  `ready_to_merge (…)`, `done`, `done_code (…)`, `carried …`, `dropped …`) × active/queued × with/without an open item
  or roadmap promotion; `buildPlanBoard` groups by roadmap in overview order, counts per column, filter by group, empty
  board. e2e: a fixture set with one card in each derived column; the sidebar opens the Board; each column shows its cards
  under the right roadmap header; folding; the group filter; the details dialog; at 1280 the five columns sit in one
  row (`expectLayout`); at 390 the tabs switch columns and `expectNoSidewaysScroll` holds; light and dark.
- **Unknowns:**
  - Where open promotions come from without one forge call per project on every page load; recommended: the same
    cached `listCockpitIssues` read the roadmap page uses (`src/forge/read-cache.ts`), confirmed by research.
  - The sidebar icon name in the installed lucide version (`KanbanSquare` or `SquareKanban`).
- **Input:** context/archive/2026-12-02-plan-board-shows-roadmap-items/change.md

### PL-2: The owner picks what comes next
- **Change ID:** `plan-board-owner-picks-next`
- **Status:** done_code (2026-12-02; waiting: release)
- **Outcome:** each card in Backlog and Next has a "Move to…" menu (Backlog, Next); Next holds the owner's picks in the
  owner's order, reordered with the theme's `SortableList` (keyboard too). Picks are stored in COCKPIT (a new table:
  repository key, roadmap slug, item ID, position, who picked it and when; unique per item), shared by every signed-in
  member, and a pick whose item is no longer open or whose roadmap is gone is dropped when the board is read. A picked
  item that gets an open promotion or starts moves to its derived column by itself. Server actions check authorization.
- **Prerequisites:** PL-1
- **Touches (estimate):** the next migration under `modules/projects/migrations`, `modules/projects/*` (picks store),
  `src/plan/plan-picks.ts`, `src/plan/move-plan-item.ts` (server action), `src/plan/plan-board.tsx`,
  `messages/en.ts`, `messages/pl.ts`, `tests/plan/*.test.ts`, `e2e/plan-picks.spec.ts`.
- **Size:** M
- **Tests:** unit: pick, unpick, reorder (first, last, same place), a second pick of the same item is one row
  (constraint), stale picks dropped, a promoted pick leaves Next. e2e: move two items of two projects to Next with the
  menu, reorder them with the keyboard, reload and see the same order, move one back; at 390 the menu works from the
  tabs.
- **Input:** context/archive/2026-12-02-plan-board-owner-picks-next/change.md

### PL-3: One button sends the picks to their projects
- **Change ID:** `plan-board-sends-picks-to-projects`
- **Status:** done_code (2026-12-02; waiting: release)
- **Outcome:** Next has a "Send to work" button; it opens a confirm dialog (the shared `ConfirmIssueForm` /
  `DetailsDialog` pattern) listing the picked items by project and saying that each becomes one cockpit issue in its
  project and wakes the project's routines. On confirm, each item goes through `promoteAndWake` with its item ID, one
  after another; the dialog shows each item's result (sent with the issue link, already sent, or failed with the
  reason and a Retry for that item). A sent item leaves Next and shows in Sent; a failed one stays in Next. Only items
  of queued roadmaps can be sent (the active roadmap's items are already in Sent); the button is off when Next is
  empty.
- **Prerequisites:** PL-2
- **Touches (estimate):** `src/plan/send-picks.ts` (server action), `src/plan/send-picks-dialog.tsx`,
  `src/plan/plan-board.tsx`, `messages/en.ts`, `messages/pl.ts`, `tests/plan/*.test.ts`, `e2e/plan-send.spec.ts`,
  `e2e/fake-forge.ts`.
- **Size:** M
- **Tests:** unit: sending three picks in two projects makes three promote calls with the right item IDs and clears
  exactly the sent picks; an already-open promotion is reported as already sent and creates nothing; a forge failure
  keeps that pick and the others still go; a missing `cockpit` label reports that project's failure. e2e against the
  fake forge: send two picks, see two issues created with the promotion marker and the routines fired (the fake
  records them), the cards in Sent with their issue links; press send again on a re-picked item and see no second
  issue; a failing project shows Retry.
- **Input:** context/archive/2026-12-02-plan-board-sends-picks-to-projects/change.md

### PL-4: An assistant reads the board
- **Change ID:** `plan-board-in-mcp`
- **Status:** done_code (2026-12-02; waiting: release)
- **Outcome:** a read tool `get_plan_board` answers the board as the page shows it: columns in order, each with its
  roadmap groups (project, slug, title, done/total) and items (ID, outcome, status, stage, blocked reason, issue link
  when sent), from the same `buildPlanBoard`; an optional `project` and project-group filter; text from watched
  repositories inside the untrusted-data markers, as the other tools. Listed in the tool catalogue and the server info.
- **Prerequisites:** PL-1
- **Touches (estimate):** `src/mcp/plan-reads.ts` (new), `src/mcp/cockpit-server.ts`, `src/mcp/tool-catalog.ts`,
  `messages/en.ts`, `messages/pl.ts` (tool copy), `tests/mcp/plan-reads.test.ts`, `e2e/mcp.spec.ts`.
- **Size:** S
- **Tests:** unit: the answer for a board with every column, an empty board, an unknown project (the existing lookup
  error), untrusted text wrapped. e2e: the MCP spec lists the tool and reads the fixture board.
- **Input:** context/archive/2026-12-02-plan-board-in-mcp/change.md

### PL-5: Drag a card between Backlog and Next
- **Change ID:** `plan-board-drag-between-columns`
- **Status:** blocked (SOFTURE/AI#1631: theme-notion's Board has no grouped, folding column sections)
- **Outcome:** on a pointer device the owner drags a card from Backlog to Next (into a chosen place) and back, using the
  theme's board part once it ships; derived columns refuse a drop; the "Move to…" menu stays for keyboard and phone.
- **Prerequisites:** PL-2
- **Touches (estimate):** `package.json` (theme bump), `src/plan/plan-board.tsx`, `e2e/plan-picks.spec.ts`.
- **Size:** S
- **Tests:** e2e: drag a card from Backlog to the second place in Next, reload, same order; a drop on Sent is refused;
  the keyboard move announces the target column.
- **Input:** context/changes/plan-board-drag-between-columns/change.md

## Owner decisions and checks

## Done
- **PL-1** `plan-board-shows-roadmap-items`: the Board tab ("Tablica") shows every open roadmap item of every watched project in five columns under their roadmaps; archived in `archive/2026-12-02-plan-board-shows-roadmap-items/`
