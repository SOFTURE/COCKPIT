# Implementation review: health-in-mcp-answers

| # | Severity | Finding | Decision |
| --- | --- | --- | --- |
| 1 | Suggestion | The CLI's answer schemas (`cli/answer-schemas.ts`) strip the new `health` field, so the CLI does not show it. | Out of this item's scope (MCP answers only); the CLI keeps working because its objects are not strict. |

## Checks
- Drift from plan: none. `toProjectAnswer` passes `row.health` through; both read tools use it.
- Tests: one exact-JSON test per health kind, the unhealthy detail lists its titles, a hostile title is defused inside
  one marker pair (`tests/mcp/health-answers.test.ts`); the existing overview answer test gained the field.
- Security: firing titles reach the assistant only inside `wrapAnswer`; no write to Grafana.

## Decisions (auto)
- Verdict: ready to archive.
