# Plan review: overview-shows-what-to-release

**Verdict:** sound after the fixes below, applied to `plan.md`.

| # | Severity | Finding | Decision |
| --- | --- | --- | --- |
| 1 | Major | The Deploys page counts package-update pull requests, the row counts bumped packages; the item says both screens must agree, and the first draft left Deploys alone | Fixed: Deploys uses the same count (phase 1) |
| 2 | Major | The project page's header keeps #370's sentence from `state.json`, so it could contradict the row | Fixed: same module (phase 1) |
| 3 | Major | Exact tab counts on a worker's shared database depend on what other specs watch | Fixed: the spec has its own server and database (phase 4) |
| 4 | Minor | With unknown packages the sum would look exact | Fixed: it counts as a lower bound (contract) |
| 5 | Minor | `--json` drops fields the CLI's schema does not name | Covered in phase 3 |
| 6 | Minor | `release.lastDeployAt` has no place when `release` is null | Accepted: the contract keeps `release: null` |
