# Research: plan-board-shows-roadmap-items

## How things work today
- Every watched project's last good `context/state.json` and its last good list of cockpit issues are stored by the
  scan in `projects.reads` (`modules/projects/reads.ts`, `findReads`): `state` and `issues` (JSON, the forge's issue
  answers with `number`, `state`, `body`, `url`, `title`). A page that needs both reads them from the database, never
  from the forge (`src/inbox/load-inbox.ts` does the same).
- The state gives the active roadmap (items with `status`, `stage`, `detail`, `prerequisites`) and the queued roadmaps
  (items with `status` only). Item statuses are keywords (`ready`, `in_progress`, …); hand-kept states may carry the
  roadmap's full text (`blocked (owner: …)`, `carried (to …)`), so the keyword is taken with `parseStatus`
  (`src/roadmap/parse-roadmap.ts`) and the parentheses give the reason.
- Classification exists: `groupStatus` (`src/roadmap/build-roadmap-view.ts`) and `isOpenItemStatus`
  (`src/roadmap/promote-roadmap.ts`). Open promotions come from `findOpenPromotions` + `findPromotion` over issues
  (`promotion-marker.ts`); the later roadmap's slug is `LATER_ROADMAP_SLUG` = `later` (`src/forge/issues.ts`).
- Overview order: `loadInbox().then(loadOverview)` (cached per request, the layout already calls it) gives the rows in
  status-then-name order with `key`, `fullName`, `groupId`.
- The roadmap page is `/projects/<owner>/<name>/roadmaps/<slug>`; each item is anchored `#item-<ID>`
  (`src/roadmap/roadmap-view.tsx`).
- Navigation: `src/shell/navigation.ts` (order locked by `tests/shell/navigation.test.ts` and `e2e/sign-in.spec.ts`),
  icons in `src/shell/app-sidebar.tsx`, labels in `messages/*.ts` `shell`.
- Shared UI: `PageLayout`, `PageTabs`/`TabPanel` + `pickTab`/`tabHref`, `SectionCard`, `DetailsDialog`,
  `ItemIdColumns`, theme `FoldRow` (native `<details>`, `isOpenInitially`), theme `FilterChip` (a dropdown filter pill;
  not used in COCKPIT yet), `EmptyState`, `app-loading.tsx`.
- No list in COCKPIT filters by project group in the address yet; lists lay projects out by group
  (`groupProjects`). The board filters with one group at a time (`?group=<id>` or `none`).

## Unknowns answered
- Open promotions without forge calls on page load: the scan's stored issues (`reads.issues`), refreshed every scan
  (and on Refresh). No `listCockpitIssues` per page load; no read cache needed.
- Sidebar icon: lucide-react exports `SquareKanban` (there is no `KanbanSquare` in the installed version).
- Size: the state carries no size; the board shows the size chip only when known, so PL-1 shows none (no file read
  per roadmap on every load).

## Tests and fixtures
- e2e shares one database: the board shows every watched project, so the spec puts its own fixture projects in a
  group of their own and filters the board by it before asserting exact cards.
- The fake forge serves only issues created during the run; a fixture with a pre-existing open promotion needs a
  `presetIssues` field in `e2e/fake-forge.ts`.
- Helpers: `expectLayout`, `expectNoSidewaysScroll`, `submitRepository`, `submitGroup`, `scanUntilSettled`,
  `captureEvidence`, `openFromSidebar`.

## Risks
- Five columns at 1280 px with the sidebar leave about 190 px per column: card text must wrap, chips wrap, nothing
  overflows (checked by `expectNoSidewaysScroll` at 1280 too).
- Renaming the tab or treating `later` items differently (open owner questions): the name lives in one dictionary key
  and the `later` kind in one function (`getRoadmapKind`).
