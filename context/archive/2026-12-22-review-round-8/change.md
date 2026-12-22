---
change_id: review-round-8
title: "Security and quality review, round 8: lost access and long broadcast titles"
status: archived
roadmap_item: null
branch: claude/nice-hypatia-peng4b
created: 2026-12-22
updated: 2026-12-22
archived_at: 2026-12-22
---

## Intent
Every important finding of the eighth full review ordered by cockpit issue #366 is fixed, each with a test that fails
without its fix.

## Context
Four agents who wrote none of the fixes reviewed the project with rounds 5 to 7 applied. The areas of writes and jobs, and
of quality, tests and infrastructure, came back without an important finding for the second time.

## Constraints
- No release, no deploy, no behaviour change beyond what a fix needs.

## Notes
- Frame skipped: the reviewers reproduced both findings.
- The plan was written down next to the fixes, not before them.
- The local e2e run of round 7 had two failures. In `project-page.spec.ts` a reviewer's own scan used up the fake forge's
  counted answers; the fake now refuses on the test's word. In `packages.spec.ts` a navigation took over 10 s while
  several test suites ran at once; no lost click was found, and the helper's own time limit is gone. The count of requests, which
  that helper guards, stays.

## Decisions (auto)
- A project whose repository cannot be read keeps everything stored: only the failed read is recorded. It costs one more
  request for each project without a readable state file.
- A broadcast's title goes into the issue's body only when the issue's title had to be cut.

## Done
The two important findings of round 8 have their fixes and tests, the cheap minor ones too (pull request #369, issue #366). No owner step.
