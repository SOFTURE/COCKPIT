---
change_id: forge-write-refusal-log
title: "A write another token completes leaves no error in the log"
status: archived
roadmap_item: null
branch: claude/nice-hypatia-wfrln8
created: 2026-12-07
updated: 2026-12-07
archived_at: 2026-12-07
---

## Intent
A forge write (a cockpit issue, a workflow dispatch) that one token is refused but the next token completes leaves no
`forge write failed` error in the log. A write every token is refused, or one the forge could not answer, is still
logged once at error.

## Context
Cockpit issue #303: production logs (v2026.12.06) carry two `forge write failed` errors (kind `refused`, status 403,
`POST /repos/SOFTURE/COCKPIT/issues`) in the same second as the successful creation of issues #296 and #300. They raise
the error count shown for the project and can fire the "COCKPIT · error series" alert.

## Constraints
- Owns: `src/forge/client.ts`, `src/forge/token-router.ts`, `src/projects/forge-access.ts`,
  `tests/forge/client-logging.test.ts`, `tests/forge/token-router.test.ts`.
- A write is never sent twice once the forge may have taken it (the router's existing rule stays).
- No release, tag, publish or deploy (#303 says so).

## Notes
- Frame skipped: the issue names the outcome and the test; research confirmed the cause in the code.

## Decisions (auto)
- Cause: not a duplicate write and not a misread secondary rate limit. The first token (it reads the public
  repository) was refused the write with 403; the inner client logged that at error before the router sent the write
  to the repository owner's token, which created the issue. A 403 creates nothing, so only one issue existed.
- Fix in the logging, not the routing: the router keeps asking the token that read the repository first.

## Done
A forge write one token is refused and the next completes no longer logs `forge write failed`; a write every token
refuses logs it once at error with status, kind and token label (cockpit issue #303). No owner step.
