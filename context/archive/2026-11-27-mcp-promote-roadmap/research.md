# Research: mcp-promote-roadmap

## How promotion works today
- `promoteRoadmapAction` (`app/(app)/projects/[owner]/[name]/roadmaps/[slug]/actions.ts`): `requireUser`, zod form parse,
  `loadWatchedRepositories` lookup by key, `loadRoadmapView` (re-read now), `promoteRoadmap` (queued only, open items
  only, marker lookup, label check, serialised per promotion), then `wakeAfterIssue(await getWakeDependencies(), …)`
  unless `alreadyPromoted`, `revalidatePath`, message from `roadmapView.promote`.
- `promoteRoadmap` (`src/roadmap/promote-roadmap.ts`) is pure over a `ForgeClient`; its tests
  (`tests/roadmap/promote-roadmap.test.ts`) use the memory forge. No test exercises the action itself (it needs Next).
- `wakeAfterIssue(deps | null, issue)` returns `WakeSummary | null` (null without deps or on a storage failure).
- An unknown repository or slug answers `promote.not_queued` in the action.

## The MCP write pattern
- `registerAnswerTool` in `src/mcp/cockpit-server.ts`, registered only when `canWrite` (the package hides write tools
  when `allowWrites` is false: `MCP_ALLOW_WRITES=0`, `softure.config.ts`).
- `answerAsAccount` (`src/mcp/answer-as-account.ts`) resolves the account name with `findAnswererName(db, userId)`.
- Production wiring in `src/mcp/create-server.ts`; the reader's `readRoadmap(key, slug)` is the page's loader.
- Tests build the factory with `FIXTURE_READER` (in-memory roadmaps, `promotions: []`) and a memory forge for writes.
- Catalog parity: `expectToolCatalogMatchesServer` (tests/mcp/server.test.ts); read/write tool counts are pinned there.

## SOFTURE modules
- `@softure-ai/mcp-access` covers registration, access (canWrite) and error mapping (`withToolErrors` hints). No gap.

## Risks
- CT-41/CT-42 edit `cockpit-server.ts`, `tool-catalog.ts`, `messages/*`, `server.test.ts` (counts) in parallel:
  expect textual conflicts; resolve by keeping both blocks.
- Callers of `createCockpitServerFactory` in tests (`tests/cli/run-cli.test.ts`, `tests/locale/polish-surfaces.test.ts`)
  must pass the new dependency.
