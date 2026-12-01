# Research: ultra-stable-e2e

## Failures since 2026-11-30 (CI `ci` workflow, job `e2e`)
| Run | Spec | Cause | State on master |
| --- | --- | --- | --- |
| 46730488137, 46730388963 | grouped-projects.spec.ts:63 | `evaluateAll` before the group sections render | fixed in PR #228 (other thread) |
| 46602413312 | cli.spec.ts:110 | label on that branch changed (`Queued` moved into the details table) | already matches master |
| 46400223223 | cli.spec.ts:110 | lines compared whole; column padding follows other projects' rows | cells compared since; trailing padding still compared |
| 46559836486 | slow-repository-list.spec.ts:12 | the workflow spec read the token's list first; the server keeps it | open |
| 46463958367 | broadcast-workflow.spec.ts:77 | dispatched run left `queued` early | fixed (runs stay queued until the test starts them) |
| 46449114184, 45927667949 | scheduled.spec.ts weekly task | relative time in the compared text; both widths in one test | fixed; the Done count `+1` race remains |
| 46447637236 | answer.spec.ts:67 | `submitRepository` waited 30 s for an action the press never sent | open |
| 46442671268, 46425806606 | project-error-tab.spec.ts:86 | boxes read once before layout | fixed with `readBoxesTogether` in a poll |
| 45841440408, 45839443852, 45828585395 | overview, project-groups, project-settings | timeouts and boxes read once | specs split since; project-settings phone boxes still read once |

## The race class still in the specs
A search for one-shot reads (`boundingBox()`, `evaluateAll`, `page.evaluate` of `scrollWidth`, `innerText()`,
`isVisible()`) outside a poll or `toPass` finds them in 22 files (grouped-projects excluded):
- sideways-scroll reads in 21 places, each copied inline;
- box reads in actions-workflow-run, answer, broadcast, grouped-other-lists, grouped-sidebar, header-refresh, inbox,
  project-groups, project-history, project-page, project-settings, scheduled and settings;
- `evaluateAll` order checks in grouped-broadcast-picker, grouped-other-lists, grouped-sidebar, routines and the
  shared `expect-list-entry-rows.ts`;
- `openFoldListRow` decides on `isVisible()` once and clicks once.

The helpers `expect-row-state.ts`, `expect-send-row.ts`, `expect-routine-row.ts`, `expect-result-badge.ts`,
`expect-fold-row-column.ts`, `expect-id-columns.ts` and `expect-touch-target.ts` already wrap their reads in `toPass`
or `expect.poll`, and `read-boxes-together.ts` reads several boxes in one frame. The fix generalises that pattern.

## Shared state
The specs share one PGlite database per server and scan in parallel (`fullyParallel`, 2 workers in the first CI
pass, 4 in the second). Specs already use repositories of their own and compare only their rows; the remaining
order dependency is the slow-list server's repository cache (`src/projects/repository-list-cache.ts`), read by
both slow-list specs. `--repeat-each` cannot be used to prove stability: specs that create fixed-name groups and
repositories fail on their second repetition by design (the coordinator's note), so stability is proven by repeated
full runs on a fresh database.

## SOFTURE packages
No new gap found in `@softure-ai/testing`: `submitLogin`'s wait (SOFTURE/AI#1554) is fixed in 0.6.2, which master uses.
