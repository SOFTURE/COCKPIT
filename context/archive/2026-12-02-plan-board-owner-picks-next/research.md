# Research: plan-board-owner-picks-next

## How the board works today (master f111a94)
- `src/plan/place-plan-item.ts`: `placePlanItem({ kind, status, hasPromotion, isPicked })` already returns `next`
  for a picked item of a queued roadmap that is not started and not promoted; every other case wins over the pick
  (done, in progress, sent, hidden). So "a promoted or started pick leaves Next by itself" needs no new rule.
- `src/plan/build-plan-board.ts`: `buildPlanBoard({ projects, reads, filter, picks })` takes `picks` as a set of
  `planPickKey(projectKey, slug, itemId)`; every column holds roadmap groups in overview order. MCP (PL-4, lane B)
  will read the same `columns[].groups` shape, so the shape stays.
- `src/plan/load-plan-board.ts` reads the overview order and the stored reads (`modules/projects/reads.ts`); no forge
  call. `app/(app)/plan/page.tsx` renders `PlanBoardView` (`src/plan/plan-board.tsx`) with `PlanCard`
  (`src/plan/plan-card.tsx`: a button that opens `DetailsDialog`).

## Storage
- Module `modules/projects` (schema `projects`), drizzle tables in `schema.ts`, migrations up to
  `0020_drop_digest_and_mailing.sql`; the manifest lists its tables (`index.ts`). `repositories.repository_key` is
  unique, so a pick can reference it with `ON DELETE CASCADE` (a project no longer watched loses its picks).
- Store pattern: `modules/projects/groups.ts` (Result values, constraint violations as codes, `fail` logs a label
  only). Transactions: `db.transaction` (`reads.ts`, `routines.ts`). Tests: `tests/support/test-context.ts`
  (`createTestContext` migrates a PGlite database).

## Actions and authorization
- Server actions live in `app/(app)/<screen>/actions.ts`, start with `requireUser()` (teammates act, FR-16) or
  `requireAdmin()` (configuration). The roadmap promote action is a member action (`requireUser`), so picks are too:
  the pick is shared by the team (roadmap Decisions).
- Who: `user.id` and `getAnswererName(user)` (`src/team/answerer-name.ts`).

## Theme parts (theme-notion 0.45.0)
- `RowActionsMenu` (a row's "More actions" menu; `actions` with `id` → `data-row-action`), used by
  `src/scheduled/scheduled-row-menu.tsx`, `src/projects/project-group-forms.tsx`.
- `SortableList` / `SortableItem` / `SortableHandle`: keyboard Space/Enter picks up, arrows move, Space/Enter drops,
  Escape cancels; `onReorder(next, move)`; `getItemLabel`, `instructions`, `announcements` for screen readers.
- No part moves a card between lists (SOFTURE/AI#1607, PL-5).

## e2e
- The e2e database is shared by every spec; `e2e/plan.spec.ts` filters by its own project group and asserts exact
  counts (Next 0), so the picks spec needs its own fixture projects and group (`e2e/fake-forge.ts`,
  `e2e/fixtures.ts`). Helpers: `expectLayout`, `expectNoSidewaysScroll`, `toPass` order checks
  (memory `cockpit-e2e-helpers`).

## Risks
- Dropping stale picks while a project's state does not read would lose the owner's picks on a scan failure: only
  picks of projects whose state reads are judged; the others are kept.
- A board read is a page view that writes (stale picks); it is one `DELETE` by keys, only when there is something to
  drop, and its failure is logged, never shown.
- Next is ordered across projects, so it cannot be grouped by roadmap without breaking the order: groups in Next are
  consecutive runs of one roadmap, in the owner's order.
