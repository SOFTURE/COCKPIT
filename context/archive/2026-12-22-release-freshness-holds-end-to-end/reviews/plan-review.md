# Plan review: release-freshness-holds-end-to-end

**Verdict:** sound after the fixes below, applied to `plan.md`.

| # | Severity | Finding | Decision |
| --- | --- | --- | --- |
| 1 | Major | A matrix on real time cannot hold "just under 7 days" | Fixed: a standing clock in Vitest |
| 2 | Major | An e2e with a threshold of 14 passes when nothing is ever due | Fixed: a threshold of 1 day, which turns the flag on |
| 3 | Major | `deploy.sh` would address the stack named `cockpit`, not the dry run's | Fixed: `COMPOSE_PROJECT_NAME` |
| 4 | Minor | A refused write proves only `default_transaction_read_only` | Fixed: the file switches it off first |
| 5 | Minor | The matrix builds the overview as the loader does but without the loader | Accepted: both e2e specs run the loader |
