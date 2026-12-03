# Implementation review: plan-board-drag-between-columns

Verdict: approve (auto).

- Plan drift: none. The board renders the theme's `Board` (`layout="fill"`, `dragBy="handle"`), no local drag wiring;
  `src/plan/plan-board-layout.ts` maps the board and each drop; `movePlanItem` stores a pick dropped into a place in
  one transaction; the menu stays on Backlog and Next cards.
- Correctness: card ids are pick keys (item IDs repeat across projects); a refused or failed write puts the stored
  order back and shows the error above the board; a newer stored order (the re-render after any write, the menu's
  too) replaces the shown one without remounting the board, so open sections stay open.
- Finding (warning, filed): a drop released over a refusing column after the pointer passed another card of the
  origin column lands at that last place (the theme keeps its last target). Sent never takes the card, so the item's
  rule holds; the gap is the theme's and went to SOFTURE/AI#1636. The e2e leaves Next along the card's own row, so it
  proves the refusal without depending on that path.
- Finding (suggestion, accepted): the keyboard skips folded Backlog sections, so a card goes back to Backlog by
  keyboard only into an open section; the "Move to…" menu covers the rest (the change's outcome keeps it).
- Tests: unit (`plan-board-layout.test.ts` 13, `move-plan-item.test.ts` +3), view (`plan-board.test.tsx` 18), e2e
  (`plan-picks.spec.ts`: keyboard Backlog → Next announcing Next, a mouse drag into the second place kept after a
  reload, a drop on Sent refused; `plan.spec.ts` and `plan-send.spec.ts` on the Board's slots through the shared
  `e2e/plan-board.ts` helpers). Each new e2e test stays under ~10 s at 4 workers (2.6-8.2 s).
- Language: code, tests and commits in English; Polish only in `messages/pl.ts`.
- Security: the actions keep `requireUser` and zod; the new `order` is bounded (1-500 picks) and checked like a reorder.
