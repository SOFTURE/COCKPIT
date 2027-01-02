# Plan: usage-limit-from-estimate

## Goal
The limit matches the estimated level, and nothing in the roadmap waits for a measurement.

## Phase 1: The limit and the close
Discipline: test-after (configuration and context only).
- `context/workflow.json`: `ciUsage.monthMinutes` and its note.
- `context/foundation/roadmap.md`: CU-4 closed without being done, the summary, the archive.
- Done when (automated): the report reads the new limit; gates and doctor green.

## Progress
### Phase 1: The limit and the close
#### Automated
- [x] 1.1 `softure-skills ci-usage` prints the limit 3700
- [x] 1.2 Gates and doctor green
