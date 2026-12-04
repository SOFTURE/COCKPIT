---
project: "COCKPIT"
roadmap: board-drag
version: 2
status: ready
prd_version: 6
updated: 2026-12-04
---

# Roadmap board-drag: the owner drags a Board card between Backlog and Next

> Run-wide orders, read by orchestrators (not parsed):
> - Push main branch: no
> - Archive roadmap: at the end
> - Release: none ordered; the item ends `done_code (waiting: release)` until the owner's word for a release
> - Parallelism: up to 3 (BD-1, BD-2 and BD-4 own different files; BD-3 follows BD-2)
> - Owner at the keyboard: none
> - Source: cockpit issue #267 (the owner promoted LT-1 of `roadmaps/roadmap-later.md` to work now, 2026-12-03), not a
>   PRD revision; the board spec of the roadmap plan-board (`foundation/archive/2026-12-03-roadmap.md`, `## Order`,
>   "The board" and "Test rule") binds it

## At a glance

| ID | Change | Outcome | Depends on | Mode | Status |
| --- | --- | --- | --- | --- | --- |
| **BD-1** | `plan-board-drag-between-columns` | the owner drags a Board card between Backlog and "Next" instead of using its menu | — | autonomous | done |
| **BD-2** | `forge-rows-show-github-mark` | a list row that opens GitHub shows the GitHub mark instead of the in-app chevron | — | autonomous | done |
| **BD-3** | `forge-links-show-github-mark` | every text link and link button that opens GitHub carries the GitHub mark | BD-2 | autonomous | done_code (waiting: release) |
| **BD-4** | `packages-group-and-project-tabs` | Packages in group and project tabs, each tab with an ok / needs-update mark | — | autonomous | done |

## Order

**Feedback points (no new PRD FR):**
- F-1 (owner, #267, 2026-12-03): promote LT-1 "Drag a card between Backlog and Next" to work now.
- F-2 (owner, project chat, 2026-12-03 08:12Z, with a screenshot of the project History tab "Quality review"):
  links that lead to GitHub look like navigation inside COCKPIT (an arrow right), which misleads; a link that opens
  GitHub shows the GitHub icon instead of the arrow. Add it to the current roadmap.
- F-3 (owner, project chat, 2026-12-03 08:20Z, with a screenshot of the Packages page): split Packages into tabs,
  group tabs and inside them project tabs without the group prefix; details only after opening; every tab header
  shows a green check when all is current or an orange mark when something still needs an update, so the tabs
  alone verify the packages. Add it to the current changes.

**What COCKPIT already has (master 63df31b, 2026-12-03).**
- The Board (`/plan`, `src/plan/**`) with five columns grouped under roadmap headers, the "Move to…" menu and the
  owner's order in Next over the theme's `SortableList` (PL-1..PL-3 of the archived roadmap plan-board).
- theme-notion `^0.50.0` in `package.json` and the lockfile (bumped in #264). Its `Board` takes per-column
  `sections` (a fold with the app's header, folded by default), `renderColumnHeader`, `layout="fill"`, `hidden`
  columns and `applyBoardColumnsMove`: SOFTURE/AI#1631, the blocker LT-1 waited for, shipped in 0.50.0
  (theme-notion `CHANGELOG.md`, 0.50.0).

**Framing.** One item, size S: adopt the theme's `Board` on the plan board so a pointer drags a card between Backlog
and Next; no local drag wiring (SOFTURE packages first).

### Decisions (auto)
- F-2 → two items by the owner's standard rule (one shared component, app-wide, rollout as its own item): BD-2
  rows (the one shared forge row covers every History tab and the fired-issue rows), BD-3 text links and link
  buttons. Links to non-GitHub sites (Grafana, the deployed site) keep the generic external-link icon.
- F-2 is blocked on the theme: `ListEntry` always draws the chevron for a row with `href` and lucide 1.x ships no
  GitHub mark; filed SOFTURE/AI#1634 instead of a local override (SOFTURE packages first).
- F-3 → BD-4, blocked on the theme: `TabBar` has no per-tab status, no "nothing chosen" state and no nested-strip
  look; filed SOFTURE/AI#1635. "Details only after opening" is read as: no package card until a project tab is
  chosen; the panel shows one summary line until then. Other grouped pages keep their sections; moving them to the
  grouped tabs is a later item on the owner's word.
- Roadmap slug → `board-drag`, prefix `BD` (free among the archived and queued prefixes).
- LT-1's blocker → settled: theme-notion 0.50.0 ships the column sections, so BD-1 is `ready` with no prerequisite.

### Lanes
| Lane | Chain | Owns | Note |
| --- | --- | --- | --- |
| A | BD-1 | `src/plan/plan-board.tsx`, `src/plan/**`, `messages/en.ts`, `messages/pl.ts`, `e2e/plan-picks.spec.ts` | one item |
| B | BD-2 → BD-3 | `src/shell/external-row-link.tsx`, `src/shell/run-row.tsx`, the forge links listed in BD-3 | BD-3 starts after BD-2 merges (one theme bump, one shared mark); its inventory also touches `src/plan/plan-card.tsx`, `src/plan/send-picks-dialog.tsx` (lane A) and `src/adapters/packages/packages-details.tsx` (lane C): merge the main branch in before its READY |
| C | BD-4 | `app/(app)/packages/**`, `src/adapters/packages/**`, `src/shell/page-tabs.tsx`, `e2e/packages.spec.ts` | `messages/*.ts` shared with A and B: separate blocks, serial merges |

## Items

### BD-1: Drag a card between Backlog and Next
- **Change ID:** `plan-board-drag-between-columns`
- **Status:** done
- **Outcome:** on a pointer device the owner drags a Board card from Backlog to Next (into a chosen place) and back,
  using the theme's board part; derived columns refuse a drop; the "Move to…" menu stays for keyboard and phone.
- **From:** LT-1 of `roadmaps/roadmap-later.md` (promoted by the owner in #267), before that PL-5 of the roadmap
  plan-board (`foundation/archive/2026-12-03-roadmap.md`).
- **Prerequisites:** —
- **Touches (estimate):** `src/plan/plan-board.tsx`, `src/plan/**`, `messages/en.ts`, `messages/pl.ts`,
  `e2e/plan-picks.spec.ts` (theme-notion is already at 0.50.0).
- **Size:** S
- **Tests:** e2e: drag a card from Backlog to the second place in Next, reload, same order; a drop on Sent is refused;
  the keyboard move announces the target column.
- **Input:** context/archive/2026-12-03-plan-board-drag-between-columns/change.md

### BD-2: A row that opens GitHub shows the GitHub mark, not the in-app chevron
- **Change ID:** `forge-rows-show-github-mark`
- **Status:** done
- **Outcome:** every list row that opens a page on GitHub (a workflow run, a pull request, a release, an issue) shows
  the GitHub mark where an in-app row shows its chevron, so the owner tells at a glance that the row leaves COCKPIT;
  rows that stay inside COCKPIT keep the chevron.
- **From:** owner feedback F-2 (project History tabs CI, Quality review, Merges, Releases look like in-app
  navigation, 2026-12-03).
- **Prerequisites:** — (external: theme-notion release that closes SOFTURE/AI#1634: `ListEntry` external look and a
  GitHub mark)
- **Standard (one shared component, app-wide):** the row look lives in one place: `src/shell/external-row-link.tsx`
  becomes the forge row link (or `RunRow` / a `ForgeRowEntry` wrapper) that passes the theme's external flag with
  the GitHub mark; every `ListEntry` that opens the forge goes through it. No local chevron override, no CSS hiding
  of the theme's chevron, no vendored SVG (SOFTURE packages first). Inventory on master: `src/shell/run-row.tsx`
  (History CI, Quality review, Doctor), `src/project-page/history/history-sections.tsx:67,112` (Merges, Releases),
  `src/routines/fired-issue-row.tsx:44` (fired cockpit issues).
- **Layout spec:** the mark sits exactly where the chevron sits (trailing edge of the row, after the status badge,
  vertically centred on the title line), the theme's icon size (`size-4`, 16 px), muted foreground, the chevron's
  stroke; nothing else in the row moves (title, details, badge keep their places) at 390 px and 1280 px, light and
  dark. The whole row stays one stretched link with the hover background; it opens a new tab with
  `rel="noreferrer"`. The accessible name is the title plus the theme's "opens GitHub in a new tab" text.
- **Touches (estimate):** `src/shell/external-row-link.tsx`, `src/shell/run-row.tsx`,
  `src/project-page/history/history-sections.tsx`, `src/routines/fired-issue-row.tsx`, `package.json` and the
  lockfile (theme bump), `messages/en.ts`, `messages/pl.ts` (only if the theme needs app copy), `e2e/history*.spec.ts`,
  `e2e/expect-list-entry-rows.ts`.
- **Size:** S
- **Tests:**
  - unit: the shared forge row renders `target="_blank"`, `rel="noreferrer"`, the GitHub mark and no chevron, and its
    accessible name names GitHub; an in-app row (`AppLink`) still renders the chevron and no mark;
  - e2e, each History tab (CI, Quality review, Merges, Releases, Doctor) on the fake forge: every row link has
    `target="_blank"`, shows the GitHub mark and no chevron; the mark's box equals the chevron's box of an in-app row
    (same right inset, same 16 px size, ±1 px) at 390 and 1280 px;
  - e2e guard, app-wide: on every page the e2e suite visits, a `ListEntry` link whose `href` points to the forge has
    the mark, and a `ListEntry` link inside COCKPIT has the chevron (a new forge row that skips the shared component
    fails the suite);
  - evidence: History tabs before/after, 390 and 1280, light and dark (`softure-evidence`).
- **Input:** context/archive/2026-12-03-forge-rows-show-github-mark/change.md

### BD-3: A text link or button that opens GitHub carries the GitHub mark
- **Change ID:** `forge-links-show-github-mark`
- **Status:** done_code (waiting: release)
- **Outcome:** every text link and link button that opens GitHub (issue, pull request, run links on Overview, Inbox,
  Broadcast, Board, Packages, Deploys, the project page and its error tab) shows the GitHub mark before its text
  through one shared component; links to other sites (Grafana, the deployed site) keep the generic external-link
  icon; in-app links keep the arrow.
- **From:** owner feedback F-2 (2026-12-03), the app-wide rollout of BD-2's standard.
- **Prerequisites:** BD-2 (the mark and the shared forge link land once, in BD-2's theme bump)
- **Standard (one shared component, app-wide):** one forge text link (next to `src/shell/external-text-link.tsx`,
  same look: icon before text, `gap-1`, `size-3.5`) and the outline-button variant (`ActionLink isExternal` in
  `src/project-page/project-page-sections.tsx`) take the GitHub mark; every hand-written `<a target="_blank">` to the
  forge is replaced by it. Inventory on master: `src/overview/overview-row.tsx:38,44,61`, `src/inbox/inbox-row.tsx:154`,
  `src/inbox/answer-facts.tsx:22`, `src/inbox/answer-form.tsx:36`, `src/broadcast/send-row.tsx:66,123`,
  `src/plan/plan-card.tsx:136`, `src/plan/send-picks-dialog.tsx:65`, `src/shell/confirm-issue-form.tsx:68`,
  `src/routines/wake-chip.tsx:81`, `src/adapters/packages/packages-details.tsx:55,77`,
  `src/adapters/deploy/deploys-list.tsx:74`, `src/adapters/deploy/deploy-details.tsx:116`,
  `src/project-page/project-page-sections.tsx:60,88`, `src/project-page/error-tab.tsx` (`External`),
  `src/shell/inline-markdown.tsx:30` (mark only when the link points to the forge). Research confirms each target.
- **Layout spec:** the mark sits before the link text, 14 px (`size-3.5`), `currentColor`, `gap-1`, baseline-aligned
  with the text, the text keeps its underline; a link inside a wrapped line wraps with its mark (the mark never sits
  alone at a line end); a link button keeps its touch size, the mark replaces the trailing arrow. At 390 and 1280 px,
  light and dark, nothing else moves.
- **Touches (estimate):** the files of the inventory above, `src/shell/` (the shared link), `e2e/*.spec.ts` that
  assert these links.
- **Size:** M
- **Tests:**
  - unit: the forge text link renders the mark, `target="_blank"`, `rel="noreferrer"`; the Grafana link keeps the
    external-link icon; `inline-markdown` marks only forge links;
  - e2e guard, app-wide: on every page the e2e suite visits, every `a[target=_blank]` whose `href` is on the forge
    carries the GitHub mark, every other `a[target=_blank]` carries the external-link icon, and no in-app link
    carries either; the guard runs in the existing page specs, so a new hand-written forge link fails CI;
  - evidence: Overview, Inbox, Broadcast, Board, project page before/after, 390 and 1280, light and dark.
- **Input:** context/archive/2026-12-03-forge-links-show-github-mark/change.md

### BD-4: Packages in group and project tabs with a status on every tab
- **Change ID:** `packages-group-and-project-tabs`
- **Status:** done
- **Outcome:** the Packages page shows one tab per project group, and inside the chosen group one tab per project
  (named without the group prefix: `ASYSTENT`, not `jarmatys/ASYSTENT`); every tab header carries a status mark
  (green check: every SOFTURE package current and nothing held; orange mark: something still needs an update), so
  the owner verifies every project from the tabs alone; a project's package details show only once its tab is chosen.
- **From:** owner feedback F-3 (Packages page is one long list of cards, 2026-12-03).
- **Prerequisites:** — (external: theme-notion release that closes SOFTURE/AI#1635: `TabBar` per-tab status, no
  chosen tab, nested strip look)
- **Standard (one shared component, app-wide):** one grouped-tabs component in `src/shell/` (a group strip, the
  chosen group's member strip, a status per tab, the shown tabs in the address) built on the theme's `TabBar` through
  `src/shell/page-tabs.tsx` (CT-21's one tab pattern); a status is computed by one pure function per page
  (`getPackagesTabStatus(view)` here), the group's status by one shared rule (the worst member wins). No local tab
  strip, no hand-coloured icons (SOFTURE packages first). Other grouped pages (Projects, Monitoring) move to it only
  as their own roadmap items.
- **Status rule (packages):** `ok` (green check) = every SOFTURE package at the newest version, no held package, the
  last package update not failed; `attention` (orange) = any package behind, any held package, or the last update
  failed or still open; `unknown` (neutral hollow mark) = the read failed or the project is not a Node project (it
  never turns a group orange on its own). Group tab = `attention` if any project is, else `ok` if any is, else
  `unknown`. Each mark carries its text for assistive technology ("all current" / "needs an update" / "no data", from the `packages` message block).
- **Layout spec:** under the page header and the scan line: the group strip (the theme's page tabs, icon = folder,
  count = projects in the group, then the status mark), "No group" last. Below it, the chosen group's project strip
  in the theme's sub level, the project name without the `owner/` prefix (full name in the tab's `title`), status
  mark after the name. With no project chosen (`/packages` or `/packages?group=<g>`), the panel shows one muted line
  ("N of M projects need an update" or "All packages current", from the `packages` message block) and no card. Choosing a project tab
  (`?group=<g>&project=<owner/name>`) shows that project's existing card unchanged (last update, held packages,
  SOFTURE packages, Open project link). Default group = the first group in the owner's order. At 390 px both strips
  scroll sideways with the theme's overflow fade and keep the chosen tab in view; touch-size tabs; at 1280 px
  control height. Light and dark. A deep link to a project the group does not hold falls back to the group with no
  project chosen.
- **Touches (estimate):** `app/(app)/packages/page.tsx`, `src/adapters/packages/packages-sections.tsx`,
  `src/adapters/packages/packages-details.tsx` (status function), `src/shell/page-tabs.tsx`, a new shared grouped-tabs
  file in `src/shell/`, `messages/en.ts`, `messages/pl.ts` (the `packages` block), `e2e/packages.spec.ts`,
  `package.json` and the lockfile (theme bump).
- **Size:** M
- **Tests:**
  - unit: `getPackagesTabStatus` for each case (all current; one behind; one held; last update failed; unknown read;
    not a Node project), and the group rule (attention wins; unknown alone stays unknown; empty group);
  - unit: the grouped-tabs component strips the group prefix, keeps the full name in `title`, and puts the status
    label into each tab's accessible name;
  - e2e (`packages.spec.ts`, fake forge with two groups, one project behind and one current): the group strip shows
    the orange mark on the group holding the behind project and the green check on the other; the project strip
    names have no prefix; no package card is visible before a project tab is chosen; choosing the behind project
    shows its card with the behind badge; the address carries `group` and `project`; reload keeps both; a stale
    `project` falls back; keyboard: Tab reaches both strips and Enter opens a tab;
  - e2e layout at 390 and 1280 px: the strips do not wrap, the chosen tab is in view, tabs meet the touch target on a
    phone (`expect-touch-target.ts`);
  - evidence: Packages before/after, group strip and a chosen project, 390 and 1280, light and dark.
- **Input:** context/archive/2026-12-04-packages-group-and-project-tabs/change.md

## Done

- BD-1 (2026-12-03): a pointer drags a Board card by its handle from Backlog into a chosen place in Next and back, on
  the theme's `Board`; Sent, In progress and Done refuse a drop; the keyboard moves a card between the columns and the
  announcement names the column; the "Move to…" menu stays. Archive:
  `context/archive/2026-12-03-plan-board-drag-between-columns/`.
- BD-2 (2026-12-04): every list row that opens GitHub (History tabs, the doctor's run, fired cockpit issues) shows the
  GitHub mark in the chevron's place and announces the new tab, through one shared helper on theme-notion 0.51.0's
  `ListEntry external`; the e2e list check guards it app-wide. Archive:
  `context/archive/2026-12-03-forge-rows-show-github-mark/`.
- **BD-1** `plan-board-drag-between-columns`: released: v2026.12.04
- BD-4 (2026-12-04): Packages in group tabs and, inside the chosen group, project tabs without the `owner/` prefix,
  every tab with the theme's status mark (a group shows its worst project's); a project's card only once its tab is
  chosen, one summary line before; the shown tabs in the address. Per-tab full-name tooltip waits for SOFTURE/AI#1658.
  Archive: `context/archive/2026-12-04-packages-group-and-project-tabs/`.
- **BD-2** `forge-rows-show-github-mark`: released: v2026.12.04-2
- **BD-4** `packages-group-and-project-tabs`: released: v2026.12.04-2
- BD-3 (2026-12-04): every text link and link button that opens GitHub carries the GitHub mark and announces "opens
  GitHub in a new tab"; links to other sites keep the external-link icon; one shared link on theme-notion 0.51.0's
  `ExternalTextLink`, a source test and an e2e guard hold it app-wide. Archive:
  `context/archive/2026-12-03-forge-links-show-github-mark/`.

## Owner decisions and checks

None yet.
