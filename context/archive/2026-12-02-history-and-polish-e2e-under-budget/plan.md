# Plan: history-and-polish-e2e-under-budget

## Approach
1. `e2e/project-history.spec.ts`: the one long test becomes six serial tests (watch and scan; CI tab with counts and
   icons; quality review by address; merges; releases; doctor and an unknown tab). Each signs in with `signIn`.
2. `e2e/polish.spec.ts`: the one long test becomes serial tests: watch and scan with Polish dates; one test per
   screen in `ROUTES` (sign in, then no English copy); the inbox dialog in Polish; the evidence capture, skipped
   without `E2E_EVIDENCE_DIR`.

## Key decisions
- One test per screen instead of batches: each costs one sign-in and one page, far under the budget, and a failure
  names the screen.
- Both files are already `mode: "serial"`, so later steps read what the first step watched and scanned.

## Phase 1: Split the flows
- Files: `e2e/project-history.spec.ts`, `e2e/polish.spec.ts` (test code only: no CHANGELOG entry).
- Mode: test-after (test code only).
- Done when: gates green; both specs green; full e2e green with 4 workers, no test of the two files above 15 s. PR CI
  (all jobs) is the merge gate; master CI on the merge commit is read after the merge.

## Progress

> `- [ ]` pending, `- [x]` done. A phase ends with ` — <commit sha>` on its done items. Never rename items.

### Phase 1: Split the flows

#### Automated
- [x] 1.1 Gates green: typecheck, lint, language — d0f74e5
- [x] 1.2 Both specs green (28 passed, evidence test skipped) — d0f74e5
- [x] 1.3 Full e2e green with 4 workers (185 passed, 1 skipped, 5.0 min; longest new test 5.2 s) — d0f74e5
