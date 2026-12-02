# Implementation review: plan-board-owner-picks-next

Verdict: approve (auto).

- Drift from plan: none in scope. Two layout decisions were taken during the e2e (recorded in plan.md Decisions):
  Next's controls sit on a line above the card; the menu lists both columns with the current one off.
- Correctness: a pick is checked on the server against the stored state (`isPickable`); stale picks (not open, roadmap
  gone, promoted, started, active roadmap) are dropped on read, picks of a project whose state does not read are kept;
  a reorder from a filtered board keeps the hidden picks in their places (`mergePickOrder`). Picks cascade with the
  watched repository. Server actions start with `requireUser` and validate their input with zod.
- Finding (warning, fixed): the e2e board specs reused the address the group filter produced, which also pins the
  column shown then; with picks in the shared database `plan.spec.ts` opened on Next. Both specs keep only `?group=`.
- Finding (warning, fixed): the keyboard sensor listens for arrows a moment after the lift; the spec presses the arrow
  until the move is announced instead of a fixed wait.
- Finding (warning, filed): `RowActionsMenu`'s trigger and `SortableHandle` are 28 px on a phone outside `ListEntry`;
  touch-sized by class here, SOFTURE/AI#1620.
- Tests: store (pick last, duplicate = one row, unpick, reorder first/last/same/unknown, cascade, unwatched refused),
  core (Next order across projects, runs per roadmap, filter, stale cases, pickable), service, view, e2e 1280 and 390.
- Security: no write to a watched repository; the pick table is COCKPIT's own; no secrets logged (codes only).
