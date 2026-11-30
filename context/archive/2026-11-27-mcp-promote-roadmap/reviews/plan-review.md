# Plan review: mcp-promote-roadmap

Verdict: approve with two fixes applied.
- "One rule" holds: `loadRoadmapView`, `promoteRoadmap`, `wakeAfterIssue` are called once, inside `promoteAndWake`.
- Every test the item names is placed in a phase; the answer shape is pinned exactly.
- The only forge write remains creating the cockpit issue (AGENTS.md).

Findings:
1. (Warning, fixed) The wake dependencies must stay lazy: building them for an already promoted roadmap would change
   the action's behaviour. Fix: `getWake` is a function, called only after a new issue.
2. (Warning, fixed) `MCP_ALLOW_WRITES=0` is applied by `@softure-ai/mcp-access` (no `canWrite` then); the server test
   pins it through the package's `allowWrites` path rather than re-implementing the switch.
3. (Suggestion, accepted) e2e: pressing Promote on the page for an already promoted roadmap shows the link, not a
   button (the page hides it); the spec checks the link names the same issue number, which is what "already sent"
   means on that page.
