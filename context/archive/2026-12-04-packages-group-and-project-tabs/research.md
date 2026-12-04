# Research: packages-group-and-project-tabs

## Today
- `app/(app)/packages/page.tsx` renders `PackagesSections` (`src/adapters/packages/packages-sections.tsx`): one
  `ProjectGroupSections` section per group (CT-35), every project's `SectionCard` with `PackagesDetails` open.
- Rows: `loadPackagesPage()` keeps only projects whose packages view is `state` or `unknown` (a non-Node project, view
  `none`, is left out). So `unknown` on this page means "the read failed"; "not a Node project" never reaches it.
- Grouping: `groupProjects(rows, groups, { collator })` (`src/projects/group-projects.ts`): groups in name order, empty
  groups left out, No group last.
- Tabs: `src/shell/page-tabs.tsx` (`PageTabs`, `TabPanel`) over the theme's `TabBar`; `current` required, icon
  required, no status, no level. Inbox builds its tab model in a pure file (`src/inbox/inbox-tabs.ts`).

## Theme
- theme-notion `^0.51.0` in package.json, lockfile 0.51.0. 0.51.0 already ships SOFTURE/AI#1635: `TabBarItem.status`
  (`{ tone: success|warning|danger|neutral, label }`, mark + sr-only `, <label>` in the tab's name), `current: null`,
  `level="sub"`. 0.52.0 only adds `PageHeader actionsPlacement`. No bump is needed for BD-4; BD-2 (parallel) may bump, so BD-4 leaves package.json
  alone to avoid a lockfile conflict.
- Gap: `TabBarItem` has no `title`. Filed SOFTURE/AI#1658. The full `owner/name` stays visible in the chosen project's
  card heading meanwhile.

## Status inputs (`PackagesView`)
- `state.packages[]` (`isBehind(locked, latest)`), `state.held` (`null` = unreadable, `[]` = none),
  `state.update` (`none` | `unknown` | `pull` with `state` merged/open/closed and `checks`).

## Tests touched
- Unit: `tests/adapters/packages-sections.test.tsx` (replaced).
- e2e: `packages.spec.ts` (cards now behind a project tab: deep link `?project=`), `row-facts.spec.ts` (held packages
  test), `grouped-other-lists.spec.ts` (Packages part asserts sections).
- e2e fixtures: two new repositories of two fictional owners so the spec can put a behind project and a current one in
  two groups (`submitGroup` with an owner).
