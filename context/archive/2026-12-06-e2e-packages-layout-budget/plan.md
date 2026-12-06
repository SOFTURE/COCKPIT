# Plan: e2e-packages-layout-budget

## Approach
No code change: the cause (scans and refreshes of other specs on a shared server) was removed by `bf99120`. The change
measures the test's time under load against its budget, and closes #214 with its pull request.

## Decisions (auto)
- No new bound on the layout check's retry: every layout helper of the suite retries on the test's budget, and the
  cause was the budget spent elsewhere, not the check.
- Proof is the full suite under `--workers=4` with extra CPU load and the test's measured duration, locally and in CI.

## Phase 1: Verify under load

#### Done when
The test takes well under its 70 s under load, and full runs under `--workers=4` pass.

## Progress

> `- [ ]` pending, `- [x]` done. A phase ends with ` — <commit sha>` on its done items. Never rename items.

### Phase 1: Verify under load

#### Automated
- [x] 1.1 The test's duration under load: 11.7 s locally (full suite, `--workers=4`, two extra CPU-bound processes), 18.8 s in CI run 47598815471, of 70 s
- [x] 1.2 Five full local e2e runs under `--workers=4` pass (213 passed, 1 skipped by design each; master c8438d8, 2026-12-06)
