# Plan: broadcast-retry-by-sender

## Approach
One rule module decides who may retry; `retryBroadcastSend` enforces it with the actor every caller now passes; the
MCP path reads the token account's admin role; the detail pages hide the Retry button through the same rule.

## Decisions (auto)
- See change.md `## Decisions (auto)`.

## Phase 1: Retry only by the sender or an admin (TDD)
- Files: `src/broadcast/broadcast-retry-access.ts`, `src/broadcast/send-broadcast.ts`, `src/team/members.ts`,
  `src/mcp/retry-as-account.ts`, `src/mcp/broadcast-tool.ts`, `src/mcp/cockpit-server.ts`, `src/mcp/create-server.ts`,
  `app/(app)/broadcast/actions.ts`, `app/(app)/broadcast/[id]/page.tsx`, `app/(app)/actions/[id]/page.tsx`,
  `src/broadcast/broadcast-detail.tsx`, `src/broadcast/send-row.tsx`, `messages/en.ts`, `messages/pl.ts`, tests.
- Done when: a teammate's retry of another member's send creates nothing and is refused (core and MCP); the sender
  and an admin retry; a workflow run's send is refused for a member without admin, even its sender; Retry send is
  hidden where the rule says no; typecheck, lint, unit tests and the pull request's CI (gates, e2e, deploy-dry-run,
  cli-package, context-doctor) are green.

## Progress

> `- [ ]` pending, `- [x]` done. A phase ends with ` — <commit sha>` on its done items. Never rename items.

### Phase 1: Retry only by the sender or an admin

#### Automated
- [x] 1.1 New refusal tests fail without the check (3 failed: core issue, core workflow, MCP teammate) and pass with it — bfc6301
- [x] 1.2 typecheck, lint and unit tests pass: 1766 passed (222 files) — bfc6301
