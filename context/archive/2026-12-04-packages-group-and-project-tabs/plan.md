# Plan: packages-group-and-project-tabs

## Approach
One shared grouped-tabs pattern in `src/shell/`: a pure model (`grouped-tabs.ts`: keys, hrefs, the chosen group and
project from the address, the prefix-less project label, the group status rule) and a component (`grouped-tabs.tsx`:
the group strip and the chosen group's project strip, both through `PageTabs`). `PageTabs` gains the theme's `status`,
`level` and `current: null`, and an optional icon. The Packages page computes each project's status with one pure
function (`getPackagesTabStatus`) and shows the chosen project's existing card, or one summary line when no project is
chosen.

## Key decisions (auto)
- Address: `?group=<group id | none>&project=<owner/name>`. A `project` without `group` opens the group that holds it
  (deep links from elsewhere and the e2e stay short). An unknown group falls back to the first group; a project the
  group does not hold falls back to no project chosen.
- Status `unknown` = the packages read failed (non-Node projects are not on the page). `held === null` (unreadable
  workflow.json) does not count as held. A closed-unmerged update is not "open or failed".
- Status labels and the summary line live in the `packages` message block; the tone map (ok → success, attention →
  warning, unknown → neutral) lives in the shared grouped-tabs file.
- No theme bump: 0.51.0 already has the TabBar status; `title` per tab is SOFTURE/AI#1658, not a local workaround.
- Group tab: icon Folder, count = projects in the group. Project tabs: no icon, sub level.

## Layout spec
- Under the page header: the scan line, then the group strip (top level, touch-size on a phone, control height from
  md), then the project strip (theme sub level, same sizes), then the panel.
- Panel without a project: one muted `text-small` line. With a project: the existing card, unchanged.
- 390 px: strips scroll sideways inside themselves (theme fade), the page never scrolls sideways, the chosen tab in
  view; tabs ≥ 44 px high. 1280 px: one row each, no wrap. Light and dark through theme tokens only.

## Phase 1: Shared grouped tabs, packages status and page (test-after)
- `src/shell/page-tabs.tsx`: `status`, `level`, `current: Key | null`, optional `icon`.
- `src/shell/grouped-tabs.ts` + `.tsx`; `src/adapters/packages/packages-tab-status.ts`;
  `src/adapters/packages/packages-tabs.tsx` replaces `packages-sections.tsx`; page reads `searchParams`.
- Messages en/pl; unit tests; e2e packages, row-facts, grouped-other-lists; fake forge fixtures.

## Progress

### Phase 1: Shared grouped tabs, packages status and page

#### Automated
- [x] 1.1 `getPackagesTabStatus` and the group rule with unit tests for every case of the roadmap item — 018e660
- [x] 1.2 Grouped-tabs model and component: prefix stripped, status label in each tab's name, fallbacks (unit); per-tab `title` is SOFTURE/AI#1658 — 018e660
- [x] 1.3 Packages page in group and project tabs, summary line without a chosen project — 018e660
- [x] 1.4 e2e: packages.spec (two groups, marks, no card before choosing, address, reload, stale project, keyboard,
  390/1280 layout and touch targets), row-facts and grouped-other-lists updated: packages-tabs + packages + row-facts +
  grouped-other-lists 14 of 14 passed against a built app (2 workers) — 018e660
- [x] 1.5 Gates green: typecheck, lint, test (full vitest run exit 0; the three new test files 25 of 25) — 018e660
- [x] 1.6 Evidence 390/1280, light/dark, looked at: `/mnt/project-files/cockpit/evidence/packages-group-and-project-tabs/01-group-strip-after-1280-light.webp`, `/mnt/project-files/cockpit/evidence/packages-group-and-project-tabs/02-chosen-project-after-390-dark.webp` (and the other widths and themes) — 018e660
