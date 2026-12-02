# Plan: plan-board-sends-picks-to-projects

## Approach
A server function `sendPicks` (`src/plan/send-picks.ts`) sends the given picks one after another through an injected
`promote` (the action wires `promoteAndWake`, the roadmap page's own path). For each pick that became an issue (new or
already open) it records the issue in the project's stored read (`addStoredIssue`, `modules/projects/reads.ts`) and
deletes the pick; a failed pick stays. A server action `sendPlanPicksAction` (`app/(app)/plan/actions.ts`) checks the
member, validates the picks, runs `sendPicks` and answers one result per pick with the words to show. In the UI,
`SendPicksControl` (`src/plan/send-picks-dialog.tsx`) is a full-width button at the top of Next ("Send to work";
the Polish copy uses the owner's words), off when Next is empty; it opens an `AlertDialog` listing the shown picks grouped by project,
sends on confirm, then shows each item's result (link to the issue, or the reason with a Retry for that item).

## Decisions (auto)
- The button sends the picks Next shows (the group filter applies): the dialog lists exactly what is sent.
- The dialog keeps a snapshot of the picks taken when it opened; the page's re-render after the send does not change it.
- The control sits outside the keyed Next list and is rendered in the empty state too, so it never remounts mid-send.
- Results per item: `sent` (new issue), `already_sent` (an open issue with the same marker), `failed` (the promote
  error's words, as on the roadmap page) with a Retry that resends only that item.
- A sent item's issue is recorded in the stored read so the board places it in Sent at once (no wait for a scan).
- Members may send (`requireUser`), as they may promote on the roadmap page.

## Phase 1: Core
- Files: `modules/projects/reads.ts` (`addStoredIssue`), `src/plan/send-picks.ts`, `tests/plan/send-picks.test.ts`,
  `tests/projects/stored-issue.test.ts`.
- Mode: TDD.
- Contract: `sendPicks({ db, clock, promote }, picks) -> PickSendResult[]` in the order given;
  `addStoredIssue(db, key, issue) -> Result<boolean>` (false when that number is already stored).
- Done when: three picks in two projects make three promotes with the right item IDs and clear exactly the sent picks;
  an open promotion is `already_sent` and creates nothing; a forge failure keeps that pick and the rest go; a missing
  label is that project's failure; the board built after a send shows the items in Sent with their issue.

## Phase 2: Action and UI
- Files: `app/(app)/plan/actions.ts`, `app/(app)/plan/page.tsx`, `src/plan/send-picks-dialog.tsx`,
  `src/plan/plan-board.tsx`, `src/plan/plan-moves.tsx` (actions type), `messages/en.ts`, `messages/pl.ts`,
  `tests/plan/plan-board.test.tsx`.
- Mode: test-after.
- Done when: gates green; the view test shows the button in Next only, off when Next is empty.

## Phase 3: e2e and evidence
- Files: `e2e/plan-send.spec.ts`, `e2e/fake-forge.ts`, `e2e/fixtures.ts`.
- Mode: test-after.
- Done when: the spec sends picks of two projects (issues with the promotion marker, routines fired), sees them in
  Sent with their links, sees a project without the label fail with Retry, sees an item already promoted elsewhere
  reported as already sent with no second issue; at 390 px the button works from the Next tab; green 3 runs in a row
  and the full suite green; screenshots at 1280 and 390 px, light and dark, looked at and stored.

## Progress

> `- [ ]` pending, `- [x]` done. A phase ends with ` — <commit sha>` on its done items. Never rename items.

### Phase 1: Core

#### Automated
- [x] 1.1 Unit tests for `sendPicks` and `addStoredIssue` green (`tests/plan/send-picks.test.ts` 7, `tests/projects/stored-issue.test.ts` 3) — 0a7b419

### Phase 2: Action and UI

#### Automated
- [x] 2.1 Gates green: typecheck, lint, test (205 files, 1592/1592 after 156e2ac) — 9cd2488, 156e2ac

### Phase 3: e2e and evidence

#### Automated
- [x] 3.1 `plan-send.spec.ts` green 3 runs in a row (3/3 each) and once more after d752cac; full e2e suite 193/193 (`npm run build && npx playwright test`) — d752cac
- [x] 3.2 Screenshots at 1280 and 390 px, light and dark, looked at: project files `cockpit/evidence/plan-board-sends-picks-to-projects/01..03-*.webp` — d752cac
