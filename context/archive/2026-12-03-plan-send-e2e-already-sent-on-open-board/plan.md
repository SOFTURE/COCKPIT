# Plan: plan-send-e2e-already-sent-on-open-board

## Approach
The test holds the scan refresh, picks HL-2 on the Board, promotes HL-2 on its roadmap page in a second tab, closes
that tab and, without reloading the Board, checks Next still shows MS-1 and HL-2 and presses Send there. Every
assertion after that is unchanged.

## Phase 1: Send from the open Board
- Files: `e2e/plan-send.spec.ts`.
- Done when: the spec passes locally against a built app several runs in a row; with a scan forced between the
  promotion and the send it still passes (the old version fails then); e2e and e2e under load green in PR CI.

## Progress

> `- [ ]` pending, `- [x]` done. A phase ends with ` — <commit sha>` on its done items. Never rename items.

### Phase 1: Send from the open Board

#### Automated
- [x] 1.1 The already-sent test promotes in a second tab and sends from the Board opened before the promotion — 50dffd8
- [x] 1.2 Gates green: typecheck, lint; the spec locally against a built app 3 of 3 passed; with a scan forced between the promotion and the send (a fresh Board read shows HL-2 in Sent) the new test passes and the old one fails exactly as in CI (Next count 1, expected 2); plan.spec + plan-picks.spec + plan-send.spec with 4 workers 7 of 7 passed — 50dffd8
