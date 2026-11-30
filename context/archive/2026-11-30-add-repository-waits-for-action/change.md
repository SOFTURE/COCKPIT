---
change_id: add-repository-waits-for-action
title: "e2e adds a repository and waits for the Add action's answer"
status: archived
roadmap_item: null
branch: claude/project-thread-vdhw63
created: 2026-11-30
updated: 2026-11-30
archived_at: 2026-11-30
---

## Intent
Fix issue #195: `e2e/scan.spec.ts` ("Scan now reads a project and shows another's failure with its reason") failed
once in the `e2e` job's second pass (`--workers=4`) on PR #193 and passed on the re-run. After adding
`example-org/zeta-app`, the spec adds `example-org/epsilon-app` and expected the Settings result region to say so within
the default 5 s; it still held the previous success text when the time ran out. Find the race and fix it where it
really is, in the shared helper every spec uses to add a repository.

## Context
- Failure: https://github.com/SOFTURE/COCKPIT/actions/runs/46434661310/job/141903302272 (PR #193, job e2e, second
  pass). The region resolved 13 times to "example-org/zeta-app is now watched."; the server log shows a scan reading
  `example-org/epsilon-app` at 14:17:10, five seconds after the failure, so the repository was saved: the answer came
  late, it was not refused or lost.
- `addRepositoryAction` (`app/(app)/settings/actions.ts`) checks the access on the forge, inserts the row, queues a
  scan and calls `revalidatePath("/", "layout")`: its answer streams the whole layout render (sidebar, overview data),
  which competes with back-to-back scans of the other workers on one PGlite database.
- `e2e/submit-repository.ts` `submitRepository` clicks Add and returns at once; about 30 specs then assert the result
  text with the default 5 s, so each of them carries the same budget for the whole action round trip.
- Same class as #187 (sign-in action under load, SOFTURE/AI#1554): wait for the action's answer to finish, not for a
  fixed few seconds after the click.

## Constraints
- No test is skipped, retried or loosened: every spec still asserts the exact result text.
- The fix is the shared helper (one standard for every spec), not a longer timeout in one spec.
- No local copy of a `@softure-ai/*` helper.

## Notes
- research and frame skipped: the cause is read from the run log, the action and the helper; one e2e helper changes.

## Done
- `submitRepository` (`e2e/submit-repository.ts`) waits for the Add server action's answer to finish and for the Add
  button to be idle, so the result text every spec checks is rendered before its 5 s assertion starts, however long the
  action takes under parallel workers. Closes #195.
- The same helper waits for the Repository field's hydration (`waitForHydration`) and checks the typed value before it
  presses Add: text typed before hydration was lost and the empty required field blocked the submit (seen on this PR's
  CI in `answer.spec.ts`, hidden before as a failed 5 s result assertion).
