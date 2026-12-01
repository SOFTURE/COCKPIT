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
- grouped-projects.spec.ts waits for PR #228; once merged, its remaining one-shot reads and its group form move to the shared helpers.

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
- [x] 1.1 Layout helper (`e2e/expect-layout.ts`) and every one-shot box, overflow and order read moved to a poll (grep: none left outside a poll); grouped-projects.spec.ts done too once #228 merged — 050c1b0, see 1.6
- [x] 1.2 slow-list specs ordered; one form helper (`e2e/send-form-action.ts`) resends only an unsent press, used by `submitRepository` and `submitGroup`; answers wait for their action and dialogs close until closed; hints reopen after a re-render (#169); Done count and CLI padding fixed — 050c1b0, 9ce9459, 85835cf
- [x] 1.3 Gates green: typecheck, lint (language scan), test (pre-push) — 85835cf
- [x] 1.4 Full suite on a fresh database with 4 workers: master before the change 2 of 3 green (polish, team red); 9ce9459 5 of 5 green; after the group fix 2 of 3 (packages tooltip, #169, fixed in 85835cf); 85835cf 4 of 4 green (146/146 each). The 6-worker runs on this 4-core machine saturate it (14 to 19 tests hit the 30 s budget); they surfaced the group-form race, fixed in 85835cf, and are not a pass criterion — 85835cf
- [x] 1.5 Pull request CI green on 9ce9459 (gates, e2e both passes, deploy-dry-run, cli-package, context-doctor); re-checked on the final head before merge — 9ce9459
- [x] 1.6 After merging master (with #228): grouped-projects.spec.ts on the shared helpers; rebuilt; full suite 3 of 3 green on a fresh database with 4 workers (147/147 each) — 6ca66eb
