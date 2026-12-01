# Research: health-in-mcp-answers

## Today
- `src/mcp/answers.ts` `toProjectAnswer(row)` maps an `OverviewRow` to `project, status, brokenReasons, read,
  numbers, release, ci, qualityReview, doctor`. `toOverviewAnswer` and `toProjectDetailAnswer` both use it, so one
  field added there reaches `get_overview` and `get_project`.
- `OverviewRow.health` (`src/overview/build-overview.ts`) is a `HealthView`
  (`src/adapters/observability/health-view.ts`): `{ kind: "none" }`, `{ kind: "healthy", rules }`,
  `{ kind: "unhealthy", firing: string[] }` or `{ kind: "unknown", reason }` with `reason` one of
  `HEALTH_UNKNOWN_REASONS` or `other`. It is plain JSON already, the same value the health chip and the Production tab
  render.
- `cockpit-server.ts` wraps every answer with `wrapAnswer` (`untrustedText.wrap(JSON.stringify(...))`), which defuses
  any marker inside the value; firing titles are strings inside that JSON, so they stay between the markers with no
  extra code.
- `tests/mcp/cockpit-fixture.ts` builds the overview through `buildOverview` with no `adapterReads`, so every fixture
  project answers `health: { kind: "none" }`. `tests/mcp/server.test.ts` holds the end-to-end MCP calls and the
  hostile-text checks.
- The tool descriptions live in `messages/en.ts` and `messages/pl.ts` under `mcp.tools.getOverview` and
  `mcp.tools.getProject`.

## Source (GH-1)
GH-1 (in parallel) adds the source and folder title to the stored health value and to `HealthView`. Passing the
view through unchanged makes the source appear in the answers the moment GH-1 merges, with no second change here.

## Risks
- The overview fixture changes shape for every MCP answer test (`health: { kind: "none" }`): exact-JSON tests that list
  every field need the new field.
- GH-4 adds its own field to `answers.ts` after this merges (roadmap lane note).
