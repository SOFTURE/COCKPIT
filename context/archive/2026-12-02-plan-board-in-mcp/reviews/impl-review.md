# Implementation review: plan-board-in-mcp

Verdict: approve (auto).

- Plan drift: none. `src/mcp/plan-reads.ts` resolves the filter and maps the page's `PlanBoard`; the reader gains
  `readPlanBoard` (the page's `loadPlanBoard`) and `readProjectGroups` (`loadProjectGroups`); the tool is registered
  for every token with read-only hints; catalogue, both dictionaries, the server instructions and the README list it.
- Correctness: every column is answered in the page's order, empty ones with `count: 0`; with a project the counts are
  recomputed over that project's groups only; the project is resolved before the board is read (an unknown project
  costs no read); `newestReadAt` is shared with `list_roadmaps`.
- Finding (suggestion, accepted): the answer names the project groups, so an assistant refused with
  `mcp.group_unknown` can pick a valid name without another tool.
- Finding (suggestion, fixed): a tool description over the module's 500-character limit failed the config check;
  both descriptions shortened (450 / 464).
- Finding (suggestion, fixed): Polish literals in a unit test tripped the language gate; the test compares against
  `pl.plan.columns` instead.
- Tests: unit `tests/mcp/plan-reads.test.ts` (every column exact, all projects with unreadable, group filter, empty
  board, locale titles, unknown/invalid project, unknown group, combined filter, item link, fixture board) and
  `tests/mcp/server.test.ts` (tool lists 8/12, the call over the endpoint, filters and refusals with hints, a hostile
  roadmap title stays inside the markers); e2e `mcp.spec.ts` compares the answer with the Board page's cards.
- Security: read-only toward the watched repositories; the only write is the page's own stale-pick cleanup in
  COCKPIT's database. Text from the repositories stays between the markers.
