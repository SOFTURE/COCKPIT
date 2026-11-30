# Implementation review: mcp-promote-roadmap

Verdict: approve.
- Drift from plan: none. `wake` is null also when the project has no routine set, as the item's answer says (recorded
  under the plan's decisions).
- One rule: `promoteAndWake` is the only caller of `promoteRoadmap` and `wakeAfterIssue` for promotions; the action
  keeps `requireUser`, form parsing, the repository lookup (for `revalidatePath`), `revalidatePath` and its messages;
  a test pins that the action has no copy left.
- Behaviour of the panel unchanged: the wake dependencies are still built only after a new issue (`getWake` is lazy);
  an unknown repository or slug still answers `not_queued`; e2e `promote.spec.ts` passes unchanged.
- Access: the tool is registered only for `canWrite` (write token or write grant, `MCP_ALLOW_WRITES` not `0`); server
  tests pin the read token, the write token and the switch.
- Untrusted text: the answer carries values COCKPIT wrote only and goes through `wrapAnswer`; a test pins that the
  hostile roadmap title of the fixture is not in it.
- Refusals: every `PromoteErrorCode` maps to `roadmapView.promote.errors.*` through a `Record` (a new code fails the
  type check); an unreadable account refuses with `mcp.account_unreadable` before any forge call.
- Tests: every test the item names exists; README documents the tool.

Findings: none open.
