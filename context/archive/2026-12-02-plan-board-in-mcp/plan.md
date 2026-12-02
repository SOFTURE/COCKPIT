# Plan: plan-board-in-mcp

## Approach
A pure module `src/mcp/plan-reads.ts` resolves the filter (project by `owner/name`, project group by name) and turns
the page's own `PlanBoard` into the answer. `CockpitReader` gains `readPlanBoard(filter)` (production:
`loadPlanBoard`, the page's loader) and `readProjectGroups()` (production: `loadProjectGroups`). The server registers
`get_plan_board` as a read tool; the catalogue lists it; copy in both dictionaries.

## Decisions (auto)
- Answer shape: `{ readAt, filter: { project, group }, columns: [{ column, title, count, roadmaps: [{ project, slug,
  title, kind, done, total, pageUrl, items: [{ id, outcome, status, stage, blocked, blockedReason, waitsForDeploy,
  prerequisites, issue: { number, url } | null, itemUrl }] }] }], notReadable: [owner/name] }`; every column always
  present, in board order, empty columns with `count: 0`.
- `group` takes a group's name (trimmed, any letter case), as the page's picker shows it; an unknown name is refused
  with `mcp.group_unknown` (hint: list the group names). "No group" is not offered over MCP (the page has it; an
  assistant asks about named groups); can be added later.
- `project` and `group` combine (both must match); the project is resolved first with the existing lookup errors.
- Column titles come from the app's `plan.columns` copy in its locale; the column key stays stable for assistants.
- Read through the page's loader so stale picks are dropped exactly as the page does (COCKPIT's own database).

## Phase 1: Answer, tool and catalogue
- Files: `src/mcp/plan-reads.ts` (new), `src/mcp/cockpit-reader.ts`, `src/mcp/create-server.ts`,
  `src/mcp/cockpit-server.ts`, `src/mcp/tool-catalog.ts`, `messages/en.ts`, `messages/pl.ts`,
  `tests/mcp/plan-reads.test.ts` (new), `tests/mcp/cockpit-fixture.ts`, `tests/mcp/server.test.ts`.
- Mode: TDD.
- Contract: `findPlanGroup(groups, name) -> Result<PlanGroupOption, "mcp.group_unknown">`,
  `resolvePlanBoardFilter({ overview, groups, project?, group? }) -> Result<{ row, group, filter }, PlanBoardLookupError>`,
  `toPlanBoardAnswer({ board, overview, appOrigin, columnTitles, row, group }) -> answer`.
- Done when: unit tests cover a board with every column (exact values), an empty board, an unknown project and group,
  the project and group filters, untrusted text wrapped; the server lists `get_plan_board` for read tokens (read 8,
  write 12) and the catalogue parity test passes; gates green.

## Phase 2: e2e
- Files: `e2e/mcp.spec.ts`.
- Mode: test-after.
- Done when: the token page lists `get_plan_board`; `get_plan_board` for ledger-app answers each column's ledger-app
  groups with the same card IDs the Board page shows for them; the spec passes 3 runs in a row; full e2e green.

## Progress

> `- [ ]` pending, `- [x]` done. A phase ends with ` — <commit sha>` on its done items. Never rename items.

### Phase 1: Answer, tool and catalogue

#### Automated
- [x] 1.1 Unit tests for the answer and the server tool green; gates typecheck, lint, test green (204 files, 1593/1593) — ae620aa

### Phase 2: e2e

#### Automated
- [x] 2.1 `mcp.spec.ts` green 3 runs in a row (8/8 each); full e2e suite green (`npm run build && npx playwright test`: 191 passed, 1 skipped) — 43b9ada
