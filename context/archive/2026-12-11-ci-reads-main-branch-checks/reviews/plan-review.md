# Plan review: ci-reads-main-branch-checks

Verdict: approve with one fix applied.

| # | Severity | Finding | Decision |
| - | -------- | ------- | -------- |
| 1 | Warning | Picking the single newest non-`ci.yml` run would hide a failing `tests.yml` behind a green `context-doctor.yml` on the same commit. | Fixed in plan: summarise the newest commit's set, newest per workflow, failed if any failed. |
| 2 | Suggestion | Counting scheduled/dispatched runs (usage report, release) as CI would let a release failure mark the branch red. | Accepted: only `push` runs count beyond `ci.yml`. |
| 3 | Suggestion | Zero-jobs check costs a read per failed run. | Accepted: only failed candidates, a handful at most. |
| 4 | Check | Existing fixtures carry no `event`; a missing event must not count as push, so existing tests keep their meaning. | Covered by 1.1. |
