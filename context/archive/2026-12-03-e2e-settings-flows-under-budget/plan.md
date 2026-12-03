# Plan: e2e-settings-flows-under-budget

## Approach
Split each long test into serial tests in its own file, each signing in for itself and picking up what the step
before left in the shared database:
1. `e2e/project-groups.spec.ts` 1280 px: add the two groups; watch the three repositories; counts and order after a
   reload (with the evidence); the duplicate name.
2. `e2e/project-settings.spec.ts:75`: watch the project and add both groups; the tab is last, never the default, and
   its options are in order (with the evidence); a pick saves at once, survives a reload and Settings counts it.
3. `e2e/routines.spec.ts:61`: watch the two repositories; add the routine and Test it.
4. `e2e/grouped-broadcast-picker.spec.ts:88`: add the two groups; watch the four repositories; the picker's groups
   and boxes; a send reaches only the picked group.

## Key decisions
- Split, not speed up: research.md shows no slow app step; each action answers in about 100 ms and the cost is the
  number of full-layout renders per test.
- Each new test stays under 10 s locally under four workers, so it stays under the budget at CI's three-times load.

## Phase 1: Split the flows
- Files: the four specs above (test code only: no CHANGELOG entry).
- Mode: test-after (test code only).
- Done when: gates green; the four specs green; full e2e green with 4 workers, every new test under 10 s. PR CI (all
  jobs) is the merge gate; master CI on the merge commit is read after the merge.

## Progress

> `- [ ]` pending, `- [x]` done. A phase ends with ` — <commit sha>` on its done items. Never rename items.

### Phase 1: Split the flows

#### Automated
- [x] 1.1 Gates green: typecheck, lint, language — 013eb93
- [x] 1.2 The four specs green — 013eb93
- [x] 1.3 Full e2e green with 4 workers, every new test under 10 s (three runs: 202/202, 202/202, 203/203; after the picker split the longest new test 7.5 s) — 013eb93
