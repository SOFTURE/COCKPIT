# Plan: health-in-mcp-answers

## Approach
1. `toProjectAnswer` adds `health: row.health`, the `HealthView` the panel renders, unchanged.
2. The health tests build their own overview with `adapterReads` (the shared fixture stays as it is): one project
   per health kind; the unhealthy one's firing title carries the untrusted-data close marker and an instruction.
3. `getOverview` and `getProject` descriptions in `messages/en.ts` and `messages/pl.ts` mention health.

## Key decisions
- The view passes through as it is (no remapping): one shape for the panel and the assistant, and GH-1's source
  arrives with it.

## Phase 1: Health in the read answers
- Files: `src/mcp/answers.ts`, `messages/en.ts`, `messages/pl.ts`, `tests/mcp/**`.
- Mode: TDD.
- Done when: exact-JSON answers for `none`, `healthy`, `unhealthy` and `unknown`; `get_project` of the unhealthy
  fixture project lists its firing titles; the hostile title stays text inside one marker pair over the MCP server;
  existing MCP tests green; gates green; PR CI all green.

## Progress

> `- [ ]` pending, `- [x]` done. A phase ends with ` — <commit sha>` on its done items. Never rename items.

### Phase 1: Health in the read answers

#### Automated
- [x] 1.1 Answers carry health for each kind, exact JSON — 92f1095
- [x] 1.2 get_project lists the firing titles; a hostile title stays inside the markers — 92f1095
- [x] 1.3 Tool descriptions mention health (en, pl) — 92f1095
- [x] 1.4 Gates green: typecheck, lint, unit, e2e — 92f1095 (verified by agent: typecheck, lint, 1319/1319 unit locally; e2e in the PR's CI, the container's Playwright browser does not match the pinned version)
