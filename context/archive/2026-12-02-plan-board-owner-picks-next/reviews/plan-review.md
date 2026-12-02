# Plan review: plan-board-owner-picks-next

Verdict: approve (auto).

- Scope matches `change.md` and the board spec: menu move between Backlog and Next, Next ordered with
  `SortableList`, picks stored and shared, stale picks dropped on read, server actions behind `requireUser`.
- Finding (warning, accepted): dropping stale picks of a project whose read failed would lose them on a scan failure;
  the plan keeps them (only readable projects are judged).
- Finding (warning, accepted): the e2e database is shared and `plan.spec.ts` asserts Next 0 for its group; the picks
  spec gets its own projects and group.
- Finding (suggestion, accepted): keep `columns[].groups` for Next (runs of one roadmap) so PL-4's MCP read, built in
  parallel, needs no second shape.
- Finding (suggestion, accepted): validate a pick on the server against the stored state, so a forged form cannot
  store an arbitrary row.
- Test gaps checked: duplicate pick, reorder first/last/same place, cascade, unreadable project keeps picks, promoted
  and started picks leave Next.
