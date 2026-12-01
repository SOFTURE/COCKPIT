# Plan review: health-folder-set-per-project

Verdict: approve with two fixes applied.

| # | Severity | Finding | Decision |
|---|---|---|---|
| 1 | Warning | Adding the settings to `WatchedRepository` would touch 27 files that build its literals. | Fixed: a separate read by key in `modules/projects/health-folder.ts`; recorded under Key decisions. |
| 2 | Warning | The e2e shares the database: the spec must use repositories no other spec watches and hold the scan refresh while the form is open (`holdScanRefresh`, lesson of CT-35). | Accepted into 1.5: new fictional `omega-health-app`. |
| 3 | Suggestion | A folder set by hand skips the rules file read: one fewer forge call per scan for such a project. | Accepted. |

## Decisions (auto)
- Mode autonomous: findings decided by the reviewer's recommendation.
