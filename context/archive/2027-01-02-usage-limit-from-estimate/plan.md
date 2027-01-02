# Plan: usage-limit-from-estimate

## Goal
The limit matches the estimated level, and nothing in the roadmap waits for a measurement.

## Phase 1: The limit and the roadmap's orders
Discipline: test-after (configuration and context only).
- `context/workflow.json`: `ciUsage.monthMinutes` and its note.
- `context/foundation/roadmap.md`, `context/changes/code-analysed-once/change.md`: the archive order, and what CU-3 does when it closes.
- Done when (automated): the report reads the new limit; gates and doctor green.

## Progress
### Phase 1: The limit and the roadmap's orders
#### Automated
- [x] 1.1 `softure-skills ci-usage` prints the limit 3700
- [x] 1.2 Gates and doctor green
