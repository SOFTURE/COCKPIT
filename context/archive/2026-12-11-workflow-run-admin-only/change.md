---
change_id: workflow-run-admin-only
title: "Only an admin runs a workflow"
status: archived
roadmap_item: null
branch: claude/project-thread-xh2kh5
created: 2026-12-11
updated: 2026-12-11
archived_at: 2026-12-11
---

## Intent
Starting a "Run workflow" broadcast requires the admin role. A teammate still sees the Actions screen's Runs tab and
each run's page; the Run tab and its form are not shown to them, the server action refuses them, and the send rule
itself refuses a workflow broadcast whose sender is not an admin, so no other caller can start one by mistake.

## Context
Issue #318 (found by the re-run of the quality and security review #306, severity important): `runWorkflowAction`
(`app/(app)/actions/actions.ts`) checks only `requireUser()`, and `sendFromPanel` dispatches any active
`workflow_dispatch` workflow of any watched repository, release and deploy workflows included. The dispatch is the
one write besides cockpit issues that COCKPIT makes toward watched repositories (#180: the owner's pick). Routine
management was limited to admins for the same reason (#307).

The retry half of #318 (a retry of a failed workflow send dispatches again) is carried by the change for #319
(retry access rule `canRetryBroadcastSend`, panel and MCP), agreed between the two threads: that rule refuses a
workflow retry to a non-admin. This change does not touch the retry path.

## Constraints
- Owns: `app/(app)/actions/actions.ts`, `app/(app)/actions/(list)/page.tsx`, `src/broadcast/send-broadcast.ts`
  (`sendBroadcast` input and error union only), `src/broadcast/send-from-panel.ts`, `src/mcp/broadcast-tool.ts`
  (error hint map only), `messages/en.ts`, `messages/pl.ts` (one error and one hint), tests under `tests/broadcast/`,
  `tests/actions/`, `e2e/team.spec.ts`.
- Message broadcasts (issues) stay open to every member, from the panel, MCP and scheduled tasks.
- No release, tag, publish or deploy.

## Notes
- Frame skipped: the issue names the outcome and the expected checks; research confirmed it in the code.

## Decisions (auto)
- Server action: `requireAdmin()` (redirect to `/`), as #307's routine actions and Settings do.
- Rule: `sendBroadcast` takes `isSenderAdmin` (optional; left out reads as not an admin), and a workflow content from a
  non-admin is refused with `broadcast.workflow_admin_only` before anything is stored or dispatched. Optional keeps
  the issue callers (MCP, scheduled tasks) unchanged; the safe default refuses.
- Page: a teammate's Actions screen shows only the Runs tab (the Run tab and the form are left out, `?tab=new` falls
  back to Runs). The `/api/workflows` read route stays as it is: it reads, it dispatches nothing.

## Done
Only an admin starts a "Run workflow" broadcast: the send rule, the server action and the Actions page (a teammate sees
the Runs tab only) (issue #318, start half; the retry half is #324). No owner step.
