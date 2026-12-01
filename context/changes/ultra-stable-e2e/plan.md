# Plan: ultra-stable-e2e

## Approach
1. **One layout helper.** `e2e/expect-layout.ts`: `expectLayout(locators, check)` reads the boxes together
   (`readBoxesTogether`) and runs `check` until it passes, an element with no box counting as not laid out;
   `expectNoSidewaysScroll(page)` polls the page's sideways overflow. Every one-shot box and overflow read in the
   specs moves to them; touch-size reads use the existing `expectTouchTarget`.
2. **Order checks poll.** Every `evaluateAll` check of an order or a shape runs inside `toPass` or `expect.poll`
   (grouped-broadcast-picker, grouped-other-lists, grouped-sidebar, routines, `expect-list-entry-rows.ts`);
   `openFoldListRow` opens the row until its table shows, never clicking it shut.
3. **Order between specs.** The slow-list server's two specs become two Playwright projects, the workflow spec
   depending on the repository spec, so the list is unread when the repository spec runs.
4. **Form helper.** `submitRepository` retypes and presses again when a press sends no action within 5 s, and waits
   for the sent action's answer without a bound of its own; it never sends a second action.
5. **Counts and padding.** `scheduled.spec.ts` waits for the Done count to grow, not to grow by exactly one;
   `cli.spec.ts` drops the trailing padding before splitting a row into cells.

## Key decisions
- Repeated full runs on a fresh database prove stability, not `--repeat-each` (fixed-name data by design).
- grouped-projects.spec.ts stays as PR #228 leaves it.

## Phase 1: Stabilise the specs

- Files: `e2e/expect-layout.ts`, `e2e/*.spec.ts`, `e2e/expect-fold-list-row.ts`, `e2e/expect-list-entry-rows.ts`,
  `e2e/expect-side-holds-state-and-controls.ts`, `e2e/submit-repository.ts`, `playwright.config.ts`, `CHANGELOG.md`.
- Mode: test-after (test code only); verified by repeated runs.
- Done when: gates green; no one-shot layout read left outside a poll (grep); the full suite green on 5 fresh-database
  runs with 4 workers and 2 runs with 6 workers on this 4-core machine; the pull request's CI green.

## Progress

> `- [ ]` pending, `- [x]` done. A phase ends with ` — <commit sha>` on its done items. Never rename items.

### Phase 1: Stabilise the specs

#### Automated
- [ ] 1.1 Layout helper and every one-shot box, overflow and order read moved to a poll
- [ ] 1.2 slow-list specs ordered; `submitRepository` resends only an unsent press; Done count and CLI padding fixed
- [ ] 1.3 Gates green: typecheck, lint (language scan), test
- [ ] 1.4 Full suite green on 5 fresh-database runs with 4 workers and 2 runs with 6 workers
- [ ] 1.5 Pull request CI green (both e2e passes)
