# Plan: mcp-promote-roadmap

## Approach
Move the action's pipeline after form parsing into `promoteAndWake` (`src/roadmap/promote-and-wake.ts`): re-read the
roadmap through an injected `readRoadmap(key, slug)` (the page's loader in production), `promoteRoadmap`, then
`wakeAfterIssue` unless already promoted. The action and a new MCP write tool `promote_roadmap` both call it. The tool's
own part (input, account name, answer shape, refusal hints) lives in `src/mcp/roadmap-promote-tool.ts`.

## Decisions (auto)
- `promoteAndWake(deps, request)`: `deps = { client, readRoadmap, getWake }` (`getWake` lazy, so an already promoted
  roadmap never builds wake dependencies, as today); `request = { repository: { key, fullName }, slug, itemId,
  requestedByName }`. Returns `Result<{ promotion, wake, loaded }, PromoteErrorCode>`; an unknown slug is
  `promote.not_queued` (the action's current behaviour).
- The repository lookup stays with the caller: the action keeps `loadWatchedRepositories` (it needs `fullName` for
  `revalidatePath`), the tool resolves the project in the overview rows (`findProjectRow`, as `get_roadmap`).
- `requestedByName` for the tool: `findAnswererName(db, userId)`; an unreadable account refuses with a new
  `mcp.account_unreadable` (copy in `mcp.errors`), and nothing is sent.
- Answer (wrapped by `wrapAnswer`): `{ project, slug, item, issueNumber, issueUrl, alreadyPromoted, wake, roadmap:
  { kind, done, total, openPromotions } }`; `openPromotions` = the loader's list plus the new issue when absent, in
  `get_roadmap`'s item shape `{ item, issueNumber, issueUrl }`.
- Refusal hints map every `PromoteErrorCode` to `roadmapView.promote.errors.*` (a `Record<PromoteErrorCode, string>`,
  so a new code fails the type check).
- `wake` in the answer is the `WakeSummary` of the new issue; null when already promoted, when routines cannot be fired
  (no ROUTINE_TOKEN_SECRET) or when the project has no routine set (`noRoutine`), as the item says.
- Annotations as `answer_entry`: not read-only, idempotent, open world.
- `CockpitServerOptions.promote: RoadmapPromoter` is required; test factories pass a refusing promoter.

## Phases
### Phase 1: `promoteAndWake` and the action (TDD)
- `src/roadmap/promote-and-wake.ts` (new); `actions.ts` calls it; `tests/roadmap/promote-and-wake.test.ts` (new):
  one issue + one wake; repeat → `alreadyPromoted`, no fire; done/carried/dropped item → `promote.item_not_open`;
  missing label → refused before any issue; the action source calls `promoteAndWake` and no longer `promoteRoadmap` or
  `wakeAfterIssue`.
- Done when: new and existing promote tests pass; typecheck and lint clean.

### Phase 2: the MCP tool (TDD)
- `src/mcp/roadmap-promote-tool.ts` (new), `src/mcp/cockpit-server.ts` (own block), `src/mcp/tool-catalog.ts`,
  `src/mcp/create-server.ts`, `messages/en.ts`, `messages/pl.ts`, `tests/mcp/server.test.ts`, test factories.
- Server tests: listed for a write token only (read 5 / write 7 counts, catalog parity); `MCP_ALLOW_WRITES=0` hides
  it; whole-roadmap and item promotion each create exactly one issue with the account's name; active roadmap refused
  with the page's `not_queued` copy; exact answer shape; a hostile title stays inside the markers.
- Done when: all gates green.

### Phase 3: e2e (test-after)
- `e2e/mcp.spec.ts`: a write token promotes ledger-v2 over MCP; the roadmap page shows the same issue number, the
  page's Promote of the same promotion is not offered again / answers already sent; a read token cannot call it.
- Done when: `npm run build && npm run e2e` green for the spec.

## Progress
- [x] Phase 1: promoteAndWake and the action — `tests/roadmap/promote-and-wake.test.ts` 9/9; existing
  `tests/roadmap/promote-roadmap.test.ts` unchanged and green.
- [x] Phase 2: the MCP tool — `tests/mcp/server.test.ts` (promoting a roadmap, 7 tests), catalog parity, Polish
  catalog; typecheck, lint, unit 1041/1041 green.
- [x] Phase 3: e2e — `npm run build` then `playwright test e2e/mcp.spec.ts e2e/promote.spec.ts`: 9/9 passed.
