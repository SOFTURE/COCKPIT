# Plan: item-id-column-alignment

## Approach
Move `ItemIdBadge` into a new shared `src/shell/item-id-columns.tsx` and add `ItemIdColumns` there: a grid with the ID
in a `min-w-16` column, the title beside it and any further lines in one body under the title (`col-start-2`). The
project page's `RoadmapItemRow` puts its detail line in that body instead of `ListEntry.details`; the roadmap view's
`ItemRow` replaces its inline grid with the component.

## Key decisions
- The ID column is `min-w-16` (not `w-16`) so a long ID never overlaps the text.
- Lines under the title share one body element (`data-id-columns-body`), so a test can measure every line at once.

## Layout spec
- 1280 and 390 px, light and dark: the left edge of every line under the title (status detail, outcome, since,
  "Open the change") equals the left edge of the title's text (±1 px); the ID tag stays in its own column.

## Phase 1: One ID column for ID-led rows

- Files: `src/shell/item-id-columns.tsx`, `src/project-page/project-page-sections.tsx`, `src/roadmap/roadmap-view.tsx`,
  `tests/shell/item-id-columns.test.tsx`, `e2e/expect-id-columns.ts`, `e2e/project-page.spec.ts`, `CHANGELOG.md`.
- Mode: TDD for the component's structure (unit), test-after for the layout (e2e measures on a production build).
- Done when: the unit test shows the body in the second column; the e2e checks at 1280 and 390 px that the
  "Open the change" line on the project page and the status detail on the roadmap view start at the title's x;
  screenshots before and after at 1280 and 390, light and dark, inspected and stored as evidence; gates green; every
  CI job on the pull request green before the merge, and master CI green after it.

## Progress

> `- [ ]` pending, `- [x]` done. A phase ends with ` — <commit sha>` on its done items. Never rename items.

### Phase 1: One ID column for ID-led rows

#### Automated
- [x] 1.1 `ItemIdColumns` shared component with unit test (`tests/shell/item-id-columns.test.tsx` 4/4); used by the project page and the roadmap view — a8a657f
- [x] 1.2 e2e measures the line alignment at 1280 and 390 px on both pages (production build; `e2e/project-page.spec.ts` 12/12) — a8a657f
- [x] 1.3 Screenshots before and after at 1280 and 390, light and dark, inspected and stored as evidence (`cockpit/evidence/item-id-column-alignment/01-project-items-{before,after}-{1280,390}-{light,dark}.webp`, `02-roadmap-items-…`) — a8a657f
- [x] 1.4 Gates green: typecheck, lint (language scan), test (1215/1215), doctor — a8a657f
