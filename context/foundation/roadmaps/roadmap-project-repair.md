---
project: "COCKPIT"
roadmap: project-repair
version: 1
status: waiting
prd_version: 3
backlog: context/backlog/roadmap-project-repair/
trigger: "cockpit-mcp-broadcast is closed and the owner promotes this roadmap (the owner asked for it on 2026-11-30)"
updated: 2026-11-30
---

# Roadmap project-repair: a broken project says why, and one press asks it to fix itself

> Queued (WORKFLOW §5.1). Run-wide orders, read by orchestrators (not parsed):
> - Push main branch: no
> - Archive roadmap: at the end
> - Release: not ordered (no release, tag, publish or deploy without the owner's word)
> - Parallelism: 1 (the three items share the new tab's files)
> - Owner at the keyboard: none
> - Source: the owner's request of 2026-11-30, with two screenshots (a project row with the red broken mark on the
>   projects list; the project's page, which shows a green "Read" badge, the tabs Waiting, Roadmaps, Changes,
>   Routines, Production, Settings and nothing about the problem): "when a project has an error, an Error tab should
>   appear as the main one, showing why the project is not read correctly, plus filing an issue straight to that
>   project so it fixes it and the project becomes readable; the issue is filed with a button"

## At a glance

| ID | Change | Outcome | Depends on | Mode | Status |
| --- | --- | --- | --- | --- | --- |
| **RP-1** | `broken-project-error-tab` | a broken project's page opens on an "Error" tab, placed first, that names every broken reason with its evidence (failed CI run, failing doctor, unreadable state, unhealthy alerts) | — | autonomous | done_code (2026-11-30; waiting: release) |
| **RP-2** | `broken-project-repair-issue` | one press on the Error tab files one cockpit issue in that project that lists the reasons and their evidence, fires the project's routines, and the tab then links the issue | RP-1 | autonomous | done_code (2026-11-30; waiting: release) |
| **RP-3** | `state-read-error-detail` | an unreadable state names exactly what failed (the contract fields that do not match, or the forge's HTTP status), stored with the read and shown on the Error tab and in the repair issue | RP-2 | autonomous | ready |

## Order

**Goal (owner, 2026-11-30).** When a watched project is broken (the red mark on the projects list), its page opens on
an "Error" tab that explains why, and a button files an issue in that project so the project's own routines fix it.
Today the page shows nothing of it: the owner's example project is broken only because its last CI run on the main
branch failed (`ci_failed`; read over the COCKPIT MCP on 2026-11-30 07:44Z: read status `ok`, CI run failed at
07:33Z on a merged pull request), and the page shows a green "Read" badge and the Waiting tab.

**Framing.** Optimising for: the owner sees the cause and acts in one press, without opening the forge. First proof:
RP-1, the tab with the reasons the scan already stores (FR-8's `BrokenReason` list and its evidence), with no new
data. Main risk: an unreadable state today stores only a category (`state_invalid`), not which field fails, so the tab
can say "the state does not match the contract" but not where; RP-3 closes that. Depth: the tab and the issue reuse
what exists (the overview's broken reasons, the read-failure notice, the promote pipeline's one-issue-then-wake rule).

**Why this order.** RP-1 is usable alone and needs no migration. RP-2 adds the button on RP-1's tab and is the second
half of the owner's ask. RP-3 needs a migration and improves both the tab and the issue body, so it goes last, after
the issue body exists. The three share the tab's files, so they run one after another. The whole roadmap waits for
cockpit-mcp-broadcast (CT-40..CT-45), which is being realised now; nothing here touches its files except
`messages/en.ts` and `messages/pl.ts` (one own block) and possibly the next migration number (RP-3).

**Sizes:** S is a view change over data the page already has; M adds a write, a migration or a new data path with
its tests.

### Starting point
- 2026-11-30 (master 00a4597). Status: `getProjectStatus` (`src/status/project-status.ts`) computes `broken` with
  `brokenReasons` from `BROKEN_REASONS = ["state_unreadable", "ci_failed", "doctor_failing", "unhealthy"]`; the
  overview (`src/overview/build-overview.ts`, `toRun`, `toDoctor`) holds the evidence (CI run url, time, pull request;
  doctor job url) and `overview-row.tsx` prints the reasons from `messages/*.ts` → `brokenReasons`.
- Project page: `app/(app)/projects/[owner]/[name]/page.tsx`; tabs from `buildProjectTabs`
  (`src/project-page/project-tabs.ts`, `PROJECT_TAB_KEYS`, default `waiting` through `pickTab`); the page computes no
  project status and shows no broken reason. A failed read shows `ReadFailureNotice`
  (`src/project-page/project-page-sections.tsx`) above the tabs, with the category only.
- Read storage: `modules/projects/reads.ts` (`READ_STATUSES`, `recordRead`); `parseProjectState`
  (`src/state/state-schema.ts`) returns `state.invalid` and drops zod's issues; `src/scan/scan-projects.ts` maps a
  forge failure to `not_readable` / `unavailable` without its HTTP status. Last migration `0013`; CT-40 takes the
  next one.
- Issues: `src/forge/issues.ts` formats the three issue kinds (answer, broadcast, promotion); `promoteRoadmap`
  (`src/roadmap/promote-roadmap.ts`) finds an open issue with the same marker before creating one; the action
  (`app/(app)/projects/[owner]/[name]/roadmaps/[slug]/actions.ts`) then calls `wakeAfterIssue`
  (`src/routines/wake-issue.ts`). CT-45 extracts that into `src/roadmap/promote-and-wake.ts`.
- Health and deploy: `loadProjectHealth` feeds the Production tab (alert names live there).

### Lanes
| Lane | Chain | Owns | Note |
| --- | --- | --- | --- |
| A | RP-1 → RP-2 → RP-3 | `src/project-page/project-tabs.ts`, `src/project-page/error-tab.tsx` (new), `src/project-page/build-project-page.ts` (status and reasons), `app/(app)/projects/[owner]/[name]/page.tsx`, `app/(app)/projects/[owner]/[name]/actions.ts` (repair action), `src/forge/issues.ts` (repair issue format), `src/project-page/repair-issue.ts` (new), `modules/projects/reads.ts`, `src/state/state-schema.ts` (error detail), `src/scan/scan-projects.ts`, the next migration, `messages/en.ts` and `messages/pl.ts` (own block) | after cockpit-mcp-broadcast; serial |

### Slices
| Slice | Items | Size |
| --- | --- | --- |
| **1. The page says why** | RP-1 | 1 M |
| 2. One press asks the project to fix itself | RP-2 | 1 M |
| 3. The exact cause of an unreadable state | RP-3 | 1 M |

**Layout rule (binding, every item).** The Error tab is a regular tab of the shared `PageTabs`, keyed `error`, labelled
"Error" (Polish copy in `messages/pl.ts`) with the `CircleAlert` (or the broken status's own) icon and the reason count as its counter, shown
**only** while the project is broken, placed **first**, and the default tab while it is shown (`pickTab` default
`error`, else `waiting`); a requested `?tab=` still wins. Inside, one `SectionCard` titled with the broken status and
one row per reason from the shared list-row components (`ListEntry` and the theme `Status`/`Badge`, the same row
anatomy as the inbox and the roadmap rows): the reason's sentence from `messages/`, its evidence as quiet meta (time
in the configured time zone) and one external link per evidence (CI run, pull request, doctor job, alert source).
`ReadFailureNotice` moves into this tab as the `state_unreadable` row's content, so the page no longer shows it above
the tabs (no duplicate). The repair button (RP-2) is the card's one primary action, at the card's top right on 1280 px
and full width under the title on 390 px, with the confirm-and-result pattern of the roadmap page's Promote (the
existing promote form components, never a copy). No new colours or sizes: theme tokens only; the CT-25..CT-35 rule
holds (one component, applied app-wide; no screen less tidy than today's). Evidence per item: screenshots at 1280 and
390 px, light and dark, of the tab for each reason, stored with `softure-evidence`, never in git.

**Test rule (every item).** Each item names its tests below (unit, view and e2e); every CI job green before its merge;
master CI green after it.

Deferred ideas: an Error answer over MCP (`get_project` already returns `brokenReasons`) and a repair button on the
projects list row; neither is in this roadmap.

## Items

### RP-1: The Error tab names why the project is broken
- **Change ID:** `broken-project-error-tab`
- **Status:** done_code (2026-11-30; waiting: release)
- **Outcome:** the owner opens a broken project and lands on the "Error" tab, first in the tab bar, which lists every
  broken reason with its evidence: `ci_failed` (the failed run's link and time, its pull request when known),
  `doctor_failing` (the `context-doctor` job link), `state_unreadable` (the read status's sentence from
  `scan.reasons`, the failed read's time and the last good read's time, i.e. today's `ReadFailureNotice`, moved here),
  `unhealthy` (the active alert names from the health read, with their source link). A project that is not broken
  shows no Error tab and opens on Waiting as today. The page computes the status with the same `getProjectStatus`
  and the same facts as the overview (one function, never a copy: extract the facts builder from
  `build-overview.ts` if needed). Copy in `messages/` (the Polish label is the word for "Error").
- **Prerequisites:** — (queued after cockpit-mcp-broadcast)
- **Touches (estimate):** `src/project-page/project-tabs.ts`, `src/project-page/error-tab.tsx` (new),
  `src/project-page/build-project-page.ts`, `src/project-page/load-project-page.ts`, `src/overview/build-overview.ts`
  (facts extraction only), `src/project-page/project-page-sections.tsx` (`ReadFailureNotice` moves),
  `app/(app)/projects/[owner]/[name]/page.tsx`, `messages/en.ts`, `messages/pl.ts`, `tests/**`, the project page e2e.
- **Size:** M
- **Unknowns:**
  - Whether the overview's facts builder can be shared as is or needs extracting into `src/status/`; recommended:
    extract `buildStatusFacts` next to `getProjectStatus`. (owner: research; blocks: no)
  - Where the alert names of `unhealthy` live (health read shape). (owner: research; blocks: no)
- **Tests:** `buildProjectTabs`: broken → `error` first and current; requested tab wins; not broken → no `error` tab,
  `waiting` current; counter = number of reasons. View tests per reason with exact text and link targets, and with all
  four reasons at once (order = `BROKEN_REASONS`). A test that the page's status equals the overview's for the same
  fixture (one rule). E2e: a fixture project with a failed CI run opens on the Error tab and shows the run link; a
  healthy one opens on Waiting; at 1280 and 390 px.
- **Risk:** two places computing the status drift apart; the shared-facts test guards it.
- **Baseline:** today the broken reason is visible only on the projects list; after: on the project page, first tab.
- **PRD refs:** FR-8, FR-10, FR-11 (owner's request 2026-11-30)
- **Input:** context/archive/2026-11-30-broken-project-error-tab/change.md

### RP-2: One press files the repair issue in the project
- **Change ID:** `broken-project-repair-issue`
- **Status:** done_code (2026-11-30; waiting: release)
- **Outcome:** on the Error tab the owner presses "Ask the project to fix it" (Polish copy in `messages/pl.ts`), confirms, and
  COCKPIT creates exactly one `cockpit` issue in that project (the same single write as an answer or a promotion,
  NFR-7; COCKPIT stays read-only otherwise): the title names the repair (`COCKPIT command: ` prefix as the other
  kinds), the body lists each broken reason with its evidence links, asks the project to restore a green main branch
  and a readable `context/state.json`, names the requester, and carries a repair marker
  (`<!-- cockpit: {"repair": [<reasons>]} -->`). Before creating, it looks for an open issue with a repair marker and
  returns it (a second press finds the first; a closed one means the project acted). Then the project's routines
  fire exactly as after a promotion (`wakeAfterIssue`, or CT-45's shared promote-and-wake function), and the fires show
  on the Routines tab. The tab shows the open repair issue's link and number instead of the button while it is open.
  Every signed-in member may press it, as with Promote; forge failures map to the promote's error messages.
- **Prerequisites:** RP-1
- **Touches (estimate):** `src/forge/issues.ts` (`formatRepairIssue`), `src/project-page/repair-issue.ts` (new:
  find-or-create), `app/(app)/projects/[owner]/[name]/actions.ts` (repair action), `src/project-page/error-tab.tsx`,
  the promote form components (reused), `messages/en.ts`, `messages/pl.ts`, `tests/**`, the project page e2e.
- **Size:** M
- **Unknowns:**
  - Whether the open repair issue is found by the scan's stored cockpit issues (no extra forge call) or by a forge
    search at press time; recommended: stored issues for the tab, a forge check at press time for idempotency, as
    promote does. (owner: research; blocks: no)
- **Tests:** `formatRepairIssue` exact title, body and marker for one and for four reasons; an injected instruction in
  a reason's evidence (a run title) stays plain text; find-or-create returns the open issue on a second call and
  creates a new one after the first is closed; the action creates the issue before the wake and does not wake when
  the issue already existed; e2e with the fake forge: press, confirm, the tab shows the issue link, the Routines tab
  shows the fire; at 1280 and 390 px.
- **Risk:** a double press creating two issues; the marker check and the per-project serialisation guard it.
- **Baseline:** today the owner opens the forge and writes the issue by hand; after: one press, one issue, routines
  fired.
- **PRD refs:** FR-5, FR-8, NFR-7 (owner's request 2026-11-30)
- **Input:** context/archive/2026-11-30-broken-project-repair-issue/change.md

### RP-3: An unreadable state names exactly what failed
- **Change ID:** `state-read-error-detail`
- **Status:** ready
- **Outcome:** when a read fails, the read row stores the detail: for `state_invalid` the first contract mismatches
  (at most 10 zod issues as `path: message`, e.g. `active_roadmap.items[3].status: invalid enum value`), for
  `not_readable` / `unavailable` the forge's HTTP status and error code; the Error tab's `state_unreadable` row and the
  repair issue body show it. A later good read clears it. Migration: `reads.failure_detail jsonb NULL` (the next free
  number after CT-40's); rollback: drop the column. The detail comes from the project's file, so it is shown as text
  and passed to the issue body escaped, never as markdown or instructions.
- **Prerequisites:** RP-2
- **Touches (estimate):** `src/state/state-schema.ts` (`parseProjectState` keeps the issues), `src/scan/scan-projects.ts`,
  `modules/projects/reads.ts`, `modules/projects/schema.ts`, `modules/projects/migrations/<next>_*`,
  `src/project-page/build-project-page.ts`, `src/project-page/error-tab.tsx`, `src/forge/issues.ts`,
  `messages/en.ts`, `messages/pl.ts`, `tests/**`.
- **Size:** M
- **Unknowns:**
  - Whether `parseProjectState`'s other callers need the detail; recommended: return it in the error value and let
    callers ignore it. (owner: research; blocks: no)
- **Tests:** `parseProjectState` on a fixture with two bad fields returns both paths in order; the cap of 10; a
  forge 403 stores `{ status: 403 }`; a later good read clears the detail; migration test on a database with old
  rows; the tab and the issue body render the detail exactly; an instruction inside a bad field's value stays text.
- **Risk:** a large or hostile state file bloating the row; the cap and a length limit per message guard it.
- **Baseline:** today "the state does not match the contract"; after: which field and why.
- **PRD refs:** FR-3, FR-8, FR-11 (owner's request 2026-11-30)
- **Input:** context/backlog/roadmap-project-repair/state-read-error-detail/change.md

## Owner decisions and checks

## Done
- RP-1 `broken-project-error-tab`: a broken project's page opens on an Error tab that names each reason with its
  evidence (archive: `context/archive/2026-11-30-broken-project-error-tab/`); waiting: release
- RP-2 `broken-project-repair-issue`: one press on the Error tab files one cockpit repair issue in the project, fires
  its routines and links the issue (archive: `context/archive/2026-11-30-broken-project-repair-issue/`); waiting: release

## Decisions (auto)
- Queue or revise the active roadmap → queue as `roadmap-project-repair` (the coordinator asked not to disturb the
  running cockpit-mcp-broadcast; promotion stays the owner's word).
- What "project error" means → the broken status (any `BrokenReason`), not only a failed read (the owner's example
  project reads fine and is broken by a failed CI run).
- Prefix → `RP` (not used by any other roadmap).
- Who may press the repair button → every signed-in member, as with Promote (the same single write).
- Order → serial RP-1 → RP-2 → RP-3 (shared tab files; the migration last).
- RP-2 marker → `<!-- cockpit-repair: {"reasons": [...]} -->` instead of `cockpit: {"repair": ...}`: the bare `cockpit:`
  marker is an owner-queue answer to COCKPIT's answer reader and to the project's own skill.
