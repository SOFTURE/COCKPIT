# Plan: mcp-read-roadmaps

## Approach
Two read tools over the existing rules. `list_roadmaps` reads only the scan's stored states and the overview (for its
order and read status) and summarises each roadmap with one pure function, `summarizeRoadmaps`. `get_roadmap` calls the
roadmap page's loader (`loadRoadmapView`) and maps the view to one JSON shape with a pure `toRoadmapAnswer`. Both
answers go through `wrapAnswer`.

## Decisions (auto)
- `loadRoadmapView` is called as is from the MCP server (research: the route is request-time; `server-only` holds).
- `CockpitReader` gains `readProjectStates` (database only) and `readRoadmap(key, slug)` (the page's loader).
- Card numbers: `done`/`total` straight from the state (the overview's numbers); `openItems = total - done`;
  `inProgress` and `blocked` count state items in those status groups (`groupStatus`); `waitingForOwner` counts the
  state's `owner_queue` entries whose `source` (before any `#`) is the roadmap's path; `nextItems` are the first 5 state
  items that `isPromotableItem`'s rule calls open, in file order (`stage` = the item's stage, `null` for queued).
- A fully done queued roadmap is one with `total > 0` and `done >= total`; left out unless `includeDone`.
- An active roadmap without a slug is listed as `active` (`ACTIVE_ROADMAP_SLUG`), which `get_roadmap` accepts.
- `pageUrl` is absolute on `config.appOrigin` (assistants follow it outside the app); `fileUrl` is the loader's link.
- `sizeTally` counts open items per size plus `unsized`; `null` with `fallback` (sizes unknown), as are item sizes.
- `get_roadmap` refuses an unknown project (`mcp.project_unknown`) and an unknown slug (`mcp.roadmap_unknown`) with copy
  from `messages/`.

## Phases
### Phase 1: the pure parts (TDD)
- `src/roadmap/parse-roadmap.ts`: `goal`; `src/roadmap/build-roadmap-view.ts`: `view.goal`.
- `src/roadmap/summarize-roadmap.ts` (new): `summarizeRoadmaps(state, { includeDone })`.
- `src/mcp/roadmap-reads.ts` (new): `toRoadmapListAnswer`, `toRoadmapAnswer`.
- Tests: `tests/roadmap/summarize-roadmap.test.ts`, `tests/mcp/roadmap-reads.test.ts`, `goal` cases in
  `tests/roadmap/parse-roadmap.test.ts`.
- Done when: the item's unit tests pass; typecheck and lint clean.

### Phase 2: the tools on the server (TDD)
- `src/mcp/cockpit-reader.ts`, `src/mcp/cockpit-server.ts` (own registration block), `src/mcp/tool-catalog.ts`,
  `src/mcp/create-server.ts`, `messages/en.ts`, `messages/pl.ts`, `tests/mcp/cockpit-fixture.ts`,
  `tests/mcp/server.test.ts`.
- Done when: both tools listed for a read token; catalog parity; `list_roadmaps` makes zero forge requests; refusals
  with their copy; an injected marker stays inside; the Polish catalog test passes.

### Phase 3: e2e (test-after)
- `e2e/fake-forge.ts`: one fictional project with an active roadmap file and a queued one; `e2e/mcp.spec.ts`: the list
  against the project page's `done/total`, `get_roadmap` against the roadmap page's items, the token page listing both
  tools at 1280 and 390 px in light and dark (`captureEvidence`).
- Done when: the mcp spec passes; the full e2e passes; CI green on the pull request.

## Progress
- [x] Phase 1: `summarizeRoadmaps`, `toRoadmapListAnswer`, `toRoadmapAnswer`, `goal` in `parseRoadmap`;
  `tests/roadmap/summarize-roadmap.test.ts` (6), `tests/mcp/roadmap-reads.test.ts` (8), goal cases (3) pass;
  `isOpenItemStatus` extracted from `isPromotableItem` so the card and the page share one open-item rule
- [x] Phase 2: tools registered for every token, catalog parity (read 5, write 6), zero fixture forge reads for
  `list_roadmaps`, one for `get_roadmap`, refusals with their copy, injected markers stay inside; `npm test` 142 files,
  1005 tests passed; typecheck and lint clean
- [x] Phase 3: `e2e/mcp.spec.ts` 5 passed (the new test: cards match the project page's `1 of 3 done`, `get_roadmap`
  items match both roadmap pages, pageUrl opens them); token page tool list at 1280/390 light/dark, same layout:
  project files `cockpit/evidence/mcp-read-roadmaps/01-token-page-tools-after-{1280,390}-{light,dark}.webp`
