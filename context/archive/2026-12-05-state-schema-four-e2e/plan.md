# Plan: state-schema-four-e2e

## Approach
Add `example-org/schema-four-app` to the fake forge with a schema 4 state: one entry in `owner_queue` (SF-1) and one in
`owner_queue_pending` (SF-3, `after: [SF-2, SF-3]`). A new test in `e2e/inbox.spec.ts`, next to the schema 3 one, watches
it, scans until settled and asserts the project's inbox tab lists exactly SF-1 and not the pending entry.

## Decisions (auto)
- A project of its own, not a schema bump of `schema-three-app`: schema 3 coverage stays.
- The inbox row is the proof of the read: an invalid state yields no entries, so one row with SF-1 settles it.

## Phase 1: Fixture and test
- Files: `e2e/fake-forge.ts`, `e2e/inbox.spec.ts`.
- Mode: test-after (the reader is merged; the test guards it).
- Done when: lint green; the full e2e suite green on the branch locally and in CI.

## Progress

> `- [ ]` pending, `- [x]` done. A phase ends with ` — <commit sha>` on its done items. Never rename items.

### Phase 1: Fixture and test

#### Automated
- [x] 1.1 Lint and unit suite green; full local e2e suite green with the new test (213 passed, 1 skipped by design, 0 flaky, retries 0; master bffa9ac + this commit, 2026-12-05) — a3f670f
