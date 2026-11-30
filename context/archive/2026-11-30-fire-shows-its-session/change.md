---
change_id: fire-shows-its-session
title: "A routine fire shows the session it started, and Promote shows its fires"
status: archived
roadmap_item: null
branch: claude/project-thread-2v7qv0
created: 2026-11-30
updated: 2026-11-30
archived_at: 2026-11-30
---

## Intent
After a Promote the owner sees on the roadmap page whether the project's routines were fired (the same fire badges
and Retry as the inbox and the Routines tab), and every fire that went through links the session the routines API
says it started (`claude_code_session_url` of the fire answer). A fire that "went through" but woke nobody can then
be checked with one click instead of reading server logs.

## Context
- Incident 2026-11-30: the owner promoted the queued roadmap workflow-dispatch of this project. COCKPIT created
  issue #190 (12:45:35Z) and fired the project's `cockpit-issues` routine (routine 10, HTTP 200 at 12:45:37Z, app
  log). No session acted on it: the scheduled task behind the routine had been bound to the project's chat session
  at 10:09Z, and that fire never reached it. The same routine at 07:00Z (issue #175) started a session that worked.
- The roadmap page shows only "Sent to work · issue #N"; the fires are visible only on the project's Routines tab.
- `src/routines/providers/claude-code/routines-api.ts` drains the fire answer unread; the routines API answers
  `{"type": "routine_fire", "claude_code_session_id": "...", "claude_code_session_url": "https://claude.ai/code/..."}`
  (code.claude.com/docs/en/routines). The e2e fake already answers that shape.
- Requested by the owner in the project chat on 2026-11-30 ("fix it"; the routine should be kicked and visible).

## Constraints
- COCKPIT's writes toward watched repositories do not change (AGENTS.md).
- The token and the request never reach a log or the page; the session URL is shown only when it is an https URL.
- Fire badges are the shared components (`src/routines/wake-chip.tsx`): the link appears wherever fires show.
- Migration moves forward only and says how to roll back.

## Notes
- `frame` skipped: the cause is measured (logs, scheduled-task state). The binding of the scheduled task to the
  project's chat session is intended (the owner, 2026-11-30); the lost delivery is the platform's, so COCKPIT's side
  is visibility only.
- Not a roadmap item: an ad-hoc fix from the owner's report (`roadmap_item: null`).

## Decisions (auto)
- Item rows show no fires (CT-25 row layout); the whole roadmap's promotion shows its fires and Retry in the header.
- The session URL comes from the routines API's answer (`claude_code_session_url`), https only, at most 500 characters.

## Done
- Every routine fire that went through links the session it started ("Session"), in the inbox, on broadcasts and on
  the Routines tab; the roadmap page shows the whole roadmap's promotion fires with Retry; waiting: release
