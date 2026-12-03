# Plan review: plan-board-drag-between-columns

Verdict: approve (auto).

- Scope matches `change.md`: the theme's `Board` only (no local drag wiring), Backlog ↔ Next by pointer into a
  chosen place, derived columns refuse a drop, the menu stays, groups under roadmap headers folded in Backlog, five
  columns at 1280 px and tabs below.
- Finding (warning, accepted): a pick into a place done as two server calls (pick, then reorder) could leave the card
  last when the second fails; the plan makes it one action and one transaction.
- Finding (warning, accepted): resetting the local order by remounting the board would fold every Backlog section
  after each move; the plan keeps one board and resets its order when the server's order changes.
- Finding (warning, accepted): `data-column` now sits on the Board's columns and on its cards; e2e selectors use the
  `data-slot` with it, never `[data-column=…]` alone.
- Finding (suggestion, accepted): the drop-to-write mapping is a pure function with unit tests, so the e2e needs only
  the three behaviours the item names plus the menu specs.
- Finding (warning, accepted): e2e pointer drags wait on the board's state (lifted, refusing, the stored order after
  a reload), never on timeouts or retries of the whole test (`cockpit-e2e-helpers`).
- Test gaps checked: a drop on a folded section header, a drop back into another roadmap's section, an empty Backlog,
  an unknown key, a refused pick (no row stored).
