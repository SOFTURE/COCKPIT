# Plan: release-pending-status

## Approach
`getAwaitingRelease` reads `release_pending` too; a queued `after_release` step is never held back; the title drops the label.

## Phase 1: Read schema 5
Done when: new unit tests fail without the change and pass with it, and CI is green.

## Progress
### Phase 1: Read schema 5
#### Automated
- [x] 1.1 Unit tests for the status, the queued step and its title (red without the change, green with it)
