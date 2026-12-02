# Research: plan-board-in-mcp

## How it works today (master 139931a)
- The board: `buildPlanBoard({ projects, reads, filter, picks })` (`src/plan/build-plan-board.ts`) returns
  `{ columns: [{ key, count, groups: [{ projectKey, projectName, slug, title, kind, done, total, cards }] }], unreadable }`.
  A card carries `id, outcome, status, stage, isBlocked, blockedReason, waitsForDeploy, prerequisites, issue`.
  `loadPlanBoard(filter)` (`src/plan/load-plan-board.ts`) builds it from the overview order, the scan's stored reads
  and the owner's picks (PL-2), drops stale picks, and makes no forge call. The page (`app/(app)/plan/page.tsx`)
  turns `?group=` into a `PlanGroupFilter` (`all`, `group`, `none`) over `loadProjectGroups()`.
- MCP: `createCockpitServerFactory` (`src/mcp/cockpit-server.ts`) registers read tools through `runLoggedTool` and
  answers JSON between the untrusted-data markers (`wrapAnswer`). Reads go through `CockpitReader`
  (`src/mcp/cockpit-reader.ts`), production wiring in `src/mcp/create-server.ts`, the test fixture in
  `tests/mcp/cockpit-fixture.ts`. `findProjectRow` (`src/mcp/roadmap-reads.ts`) resolves `owner/name` with the
  existing `mcp.project_invalid` / `mcp.project_unknown` errors and hints.
- Catalogue: `MCP_TOOL_NAMES` and `MCP_TOOL_CATALOG` (`src/mcp/tool-catalog.ts`); a parity test
  (`expectToolCatalogMatchesServer`) checks the server registers the same names; `measureServedToolLists` counts read 7 /
  write 11 today. The server info tool lists the catalogue's tools (`serverInfoTool: { tools: true }`), so a catalogue
  entry is enough for it. The token page lists the catalogue (e2e `mcp.spec.ts` checks names on it).
- Copy: `messages/en.ts` / `pl.ts` → `mcp.tools.<name>` (`title`, `description`, `example`, input descriptions) and
  `mcp.errors`; column names exist in `plan.columns`.
- Item link on the page: `/projects/<owner/name>/roadmaps/<slug>#item-<ID>` (`src/plan/plan-card.tsx`), roadmap page
  `getRoadmapHref` / `getRoadmapPageUrl`.

## Tests and data
- Unit: `tests/mcp/roadmap-reads.test.ts` pattern (pure answer functions, exact shapes), `tests/mcp/server.test.ts`
  (tool list, calls over the endpoint, markers hold against a hostile text), `tests/plan/build-plan-board.test.ts`
  (states that cover every column).
- e2e: `e2e/mcp.spec.ts` (serial, watches `example-org/ledger-app` with active `ledger-v1` LG-1 done, LG-2 in progress,
  LG-3 ready and queued `ledger-v2` LV-1, LV-2; a later test in the file promotes `ledger-v2`). The board page renders
  each group as `[data-roadmap-group="<project>#<slug>"]` with `[data-card]` cards in `region` columns.

## Risks
- `loadPlanBoard` deletes stale picks on read: the MCP read would do the same housekeeping in COCKPIT's own database
  (no watched-repository write); acceptable and consistent with the page.
- The e2e database is shared; the spec reads only ledger-app's groups and runs before the promote test.

## SOFTURE modules
- `@softure-ai/mcp-access` already gives registration, markers, the catalogue and server info; nothing new needed.
