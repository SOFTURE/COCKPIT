---
change_id: packages-group-and-project-tabs
title: "Packages in group and project tabs with a status on every tab"
status: archived
roadmap_item: BD-4
branch: claude/project-thread-s0ro6n
created: 2026-12-03
updated: 2026-12-04
archived_at: 2026-12-04
---

## Intent
The Packages page shows group tabs and, inside the chosen group, project tabs without the group prefix, each tab with an ok / needs-update mark; package details show only once a project tab is chosen.

## Context
> ### BD-4: Packages in group and project tabs with a status on every tab
> - **Change ID:** `packages-group-and-project-tabs`
> - **Status:** blocked (SOFTURE/AI#1635)
> - **Outcome:** the Packages page shows one tab per project group, and inside the chosen group one tab per project
>   (named without the group prefix: `ASYSTENT`, not `jarmatys/ASYSTENT`); every tab header carries a status mark
>   (green check: every SOFTURE package current and nothing held; orange mark: something still needs an update), so
>   the owner verifies every project from the tabs alone; a project's package details show only once its tab is chosen.
> - **From:** owner feedback F-3 (Packages page is one long list of cards, 2026-12-03).
> - **Prerequisites:** — (external: theme-notion release that closes SOFTURE/AI#1635: `TabBar` per-tab status, no
>   chosen tab, nested strip look)
> - **Standard (one shared component, app-wide):** one grouped-tabs component in `src/shell/` (a group strip, the
>   chosen group's member strip, a status per tab, the shown tabs in the address) built on the theme's `TabBar` through
>   `src/shell/page-tabs.tsx` (CT-21's one tab pattern); a status is computed by one pure function per page
>   (`getPackagesTabStatus(view)` here), the group's status by one shared rule (the worst member wins). No local tab
>   strip, no hand-coloured icons (SOFTURE packages first). Other grouped pages (Projects, Monitoring) move to it only
>   as their own roadmap items.
> - **Status rule (packages):** `ok` (green check) = every SOFTURE package at the newest version, no held package, the
>   last package update not failed; `attention` (orange) = any package behind, any held package, or the last update
>   failed or still open; `unknown` (neutral hollow mark) = the read failed or the project is not a Node project (it
>   never turns a group orange on its own). Group tab = `attention` if any project is, else `ok` if any is, else
>   `unknown`. Each mark carries its text for assistive technology (`wszystko aktualne` / `wymaga aktualizacji` /
>   `brak danych`).
> - **Layout spec:** under the page header and the scan line: the group strip (the theme's page tabs, icon = folder,
>   count = projects in the group, then the status mark), "No group" last. Below it, the chosen group's project strip
>   in the theme's sub level, the project name without the `owner/` prefix (full name in the tab's `title`), status
>   mark after the name. With no project chosen (`/packages` or `/packages?group=<g>`), the panel shows one muted line
>   ("N of M projects need an update" or "All packages current", from the `packages` message block) and no card. Choosing a project tab
>   (`?group=<g>&project=<owner/name>`) shows that project's existing card unchanged (last update, held packages,
>   SOFTURE packages, Open project link). Default group = the first group in the owner's order. At 390 px both strips
>   scroll sideways with the theme's overflow fade and keep the chosen tab in view; touch-size tabs; at 1280 px
>   control height. Light and dark. A deep link to a project the group does not hold falls back to the group with no
>   project chosen.
> - **Touches (estimate):** `app/(app)/packages/page.tsx`, `src/adapters/packages/packages-sections.tsx`,
>   `src/adapters/packages/packages-details.tsx` (status function), `src/shell/page-tabs.tsx`, a new shared grouped-tabs
>   file in `src/shell/`, `messages/en.ts`, `messages/pl.ts` (the `packages` block), `e2e/packages.spec.ts`,
>   `package.json` and the lockfile (theme bump).
> - **Size:** M
> - **Tests:**
>   - unit: `getPackagesTabStatus` for each case (all current; one behind; one held; last update failed; unknown read;
>     not a Node project), and the group rule (attention wins; unknown alone stays unknown; empty group);
>   - unit: the grouped-tabs component strips the group prefix, keeps the full name in `title`, and puts the status
>     label into each tab's accessible name;
>   - e2e (`packages.spec.ts`, fake forge with two groups, one project behind and one current): the group strip shows
>     the orange mark on the group holding the behind project and the green check on the other; the project strip
>     names have no prefix; no package card is visible before a project tab is chosen; choosing the behind project
>     shows its card with the behind badge; the address carries `group` and `project`; reload keeps both; a stale
>     `project` falls back; keyboard: Tab reaches both strips and Enter opens a tab;
>   - e2e layout at 390 and 1280 px: the strips do not wrap, the chosen tab is in view, tabs meet the touch target on a
>     phone (`expect-touch-target.ts`);
>   - evidence: Packages before/after, group strip and a chosen project, 390 and 1280, light and dark.
> - **Input:** context/archive/2026-12-04-packages-group-and-project-tabs/change.md

Owner input: F-3: the owner, 2026-12-03 08:20Z in the project chat, with a screenshot of the Packages page (group "jarmatys 6", then one long card per project: last package update, held packages, every SOFTURE package with its lock and newest version and an "Current" badge): "The Packages page should also be split into tabs, and all of it should show only after opening. Tabs per group, and inside them tabs per project, then without the prefix, since they are clearly in that group; the tab header shows whether all is OK with a green check, or an orange mark if something still needs an update. So that the tabs alone let me check quickly whether every package is updated" (translated from Polish).

Findings gathered while recording the item:
- Today: `app/(app)/packages/page.tsx` renders `src/adapters/packages/packages-sections.tsx`, which groups the cards with `ProjectGroupSections` (`src/projects/project-group-sections.tsx`, CT-35) and draws each with `PackagesDetails` (`src/adapters/packages/packages-details.tsx`; `countBehind` at :156).
- A project's packages view is `none | state | unknown` (`src/adapters/packages/packages-view.ts`).
- The one tab pattern is `src/shell/page-tabs.tsx` over the theme's `TabBar` (CT-21). theme-notion 0.50.0 `TabBarItem` has `icon` (aria-hidden by the caller) and `count` only, `current` is required, and there is no nested look: filed SOFTURE/AI#1635.

## Constraints
- Owns: `app/(app)/packages/**`, `src/adapters/packages/**`, `src/shell/page-tabs.tsx`, the new grouped-tabs file in `src/shell/`, `e2e/packages.spec.ts`, the `packages` block of `messages/en.ts` and `messages/pl.ts`.
- No local tab strip and no hand-coloured icons: the theme's `TabBar` status only.
- COCKPIT writes nothing to a watched repository except cockpit issues (and the owner-picked workflow dispatch).
- Every CI job green before the merge; no release, tag, publish or deploy without the owner's word.

## Notes
- Frame skipped: the owner gave the outcome and the roadmap framed it (F-3).
- Unblocked: SOFTURE/AI#1635 shipped in theme-notion 0.51.0 (already on master).

## Done
- BD-4 (2026-12-04): Packages in group tabs (folder, count, status mark; No group last) and, inside the chosen group,
  project tabs without the `owner/` prefix with their own mark (green check all current, orange needs an update,
  hollow no data; a group shows its worst project's); no card until a project tab is chosen, one summary line instead;
  `?group=<id|none>&project=<owner/name>` in the address, a project alone opens its group, a stale project falls back.
  Shared `src/shell/grouped-tabs.ts` + `grouped-tab-strips.tsx`. Per-tab full-name tooltip: SOFTURE/AI#1658.
  Waiting: release.
