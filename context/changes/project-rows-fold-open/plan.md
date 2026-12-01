# Plan: project-rows-fold-open

## Approach
Add one shared row, `FoldListRow` (`src/shell/fold-list-row.tsx`): a theme `ListItem` holding a theme `FoldRow` with a
name link, short badges, optional notes, a status, an eye link to the item's page and a details table. Move the
overview's long wording into the table (`buildOverviewDetails`) and give the badges short words
(`describe-overview-badges.ts`). The terminal and MCP keep `describe-overview-row.ts` as it is.

## Key decisions
- Short words and their tones are pure functions with unit tests; the row component only lays them out.
- A missing run (`none`) and a missing release read orange (warning), as the owner asked; not read / not readable stay
  grey. `getRunTone` keeps its meaning for the other screens; the badge uses its own `getRunBadgeTone`.
- The waiting badge keeps its word and number (the owner named it as the example of a good badge).
- Data attributes stay on the badges (`data-doctor`, `data-run-chip`, `data-wake`, `data-health`, `data-drift`) so
  the existing specs keep their hooks; details rows carry `data-detail`.

## Phase 1: Shared row, short badges, details table (test-after)
- `src/shell/fold-list-row.tsx`: `FoldListRow` (props: name, href, openLabel, detailsLabel, details, badges, notes,
  status, attributes).
- `src/overview/describe-overview-badges.ts`: short words and tones; `src/overview/overview-details.tsx`: the table rows.
- `src/overview/overview-row.tsx` on `FoldListRow`; messages en + pl.
- Unit tests: `tests/overview/overview-badges.test.ts`, `tests/shell/fold-list-row.test.tsx`; update
  `tests/shell/list-entry-rows.test.tsx`.
- e2e: update the specs above; new helper `e2e/expect-fold-list-row.ts` (layout at 1280 / 390, folding, links).
- Done when: gates green, e2e green on a production build, screenshots inspected.

## Progress

### Phase 1: Shared row, short badges, details table

#### Automated
- [x] 1.1 `FoldListRow` and the overview on it, messages en + pl — this commit
- [x] 1.2 Unit tests for the badge words and tones, the details rows and the shared row (`tests/overview/overview-badges.test.tsx`) — this commit
- [x] 1.3 e2e updated and green on a production build: overview, ci-from-pull-request, health, drift, grouped-projects, project-page, mcp, polish, no-prefetch (31/31) — this commit
- [x] 1.4 Screenshots at 1280 and 390, light and dark, inspected and stored as evidence (`cockpit/evidence/project-rows-fold-open/{10-overview-badges,11-overview,12-overview-open,04-overview-pl}-after-{1280,390}-{light,dark}.webp`; before = the owner's screenshot of 2026-12-01) — this commit
- [x] 1.5 Gates green: typecheck, lint (language scan), test (1219/1219), doctor — this commit
