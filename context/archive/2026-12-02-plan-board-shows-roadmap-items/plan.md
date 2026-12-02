# Plan: plan-board-shows-roadmap-items

## Approach
A pure core (`src/plan/place-plan-item.ts`, `src/plan/build-plan-board.ts`) turns the stored reads into a board:
five columns, each holding roadmap groups (project · roadmap) of cards. A server loader reads the overview order, the
stored reads and the project groups; the page `/plan` renders the columns side by side from 1280 px (`xl`) and, below,
the shared `PageTabs` with one column shown (`?column=`). The group filter is the theme's `FilterChip` with one link
per group (`?group=`), in a shared `ProjectGroupFilter`. Cards open a `DetailsDialog`. No forge call on page load.

## Decisions (auto)
- Promotions come from the scan's stored issues, not a live forge read (NFR-2: no forge call per page view).
- Tab name "Board" / "Tablica" (owner, 2026-12-02 13:01Z); route and code stay `plan`.
- Kind chip: `active`, `queued`, or `later` (slug `later`) as "put off"; later items sit in Backlog like queued ones
  (owner, 2026-12-02 13:01Z), folded like every Backlog group.
- No size chip in PL-1 (the state has none); the chip appears when a later item reads it.
- Fold: the theme's `FoldRow` (`<details>`), closed in Backlog, open elsewhere; the roadmap link is the row's action.
- Group filter: one group at a time (All, each group, No group), a link per option, so the choice is in the address.

## Phase 1: Board core (pure)
- Files: `src/plan/place-plan-item.ts`, `src/plan/build-plan-board.ts`, `tests/plan/place-plan-item.test.ts`,
  `tests/plan/build-plan-board.test.ts`.
- Mode: TDD.
- Contract: `placePlanItem({ kind, status, hasPromotion, isPicked }) -> PlanColumn | null`;
  `buildPlanBoard({ projects, reads, groupFilter, picks }) -> PlanBoard` with `columns` (key, count, groups) and
  `unreadable` projects.
- Done when: every status × kind × promotion case, grouping in overview order, counts, filter, empty board and an
  unreadable project are unit-tested and green.

## Phase 2: Page, navigation, copy
- Files: `src/plan/load-plan-board.ts`, `src/plan/plan-board.tsx`, `src/plan/plan-card.tsx`,
  `src/projects/project-group-filter.tsx`, `app/(app)/plan/page.tsx`, `app/(app)/plan/loading.tsx`,
  `src/shell/navigation.ts`, `src/shell/app-sidebar.tsx`, `messages/en.ts`, `messages/pl.ts`,
  `tests/shell/navigation.test.ts`, `e2e/sign-in.spec.ts`, `tests/plan/plan-board.test.tsx`.
- Mode: test-after.
- Contract: `/plan` behind sign-in; Plan right after Inbox; copy in both dictionaries; theme tokens only.
- Done when: typecheck, lint, unit tests green; view test renders columns, empty Next, unreadable line.

## Phase 3: e2e and evidence
- Files: `e2e/plan.spec.ts`, `e2e/fake-forge.ts` (`presetIssues`, plan fixtures), `e2e/fixtures.ts`.
- Mode: test-after.
- Done when: the spec covers sidebar → Plan, one card per derived column under the right header, folding, group
  filter, details dialog, 1280 five columns in one row (`expectLayout`), 390 tabs and `expectNoSidewaysScroll`, light
  and dark; three full e2e runs of the spec green; screenshots 1280/390 light/dark looked at and stored.

## Progress

> `- [ ]` pending, `- [x]` done. A phase ends with ` — <commit sha>` on its done items. Never rename items.

### Phase 1: Board core (pure)

#### Automated
- [x] 1.1 Unit tests for `placePlanItem` and `buildPlanBoard` green (`tests/plan/`, 39/39; written with the code, not red first) — 36a8f00

### Phase 2: Page, navigation, copy

#### Automated
- [x] 2.1 Gates green: typecheck, lint, test (190 files, 1418/1418 incl. the view test) — 36a8f00

### Phase 3: e2e and evidence

#### Automated
- [x] 3.1 e2e full suite 149/149 green (`npm run build && npx playwright test`); `plan.spec.ts` + `sign-in.spec.ts` green in 3 runs in a row — 36a8f00
- [x] 3.2 Screenshots at 1280 and 390 px, light and dark, looked at: project files `cockpit/evidence/plan-board-shows-roadmap-items/01..02-*.webp` — 36a8f00
