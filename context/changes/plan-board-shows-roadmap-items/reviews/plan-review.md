# Plan review: plan-board-shows-roadmap-items

Verdict: approve (auto).

- Scope matches `change.md` and the binding board spec: read-only board, five columns, Next empty until PL-2.
- Contracts: `placePlanItem` takes `isPicked` now (always false in PL-1) so PL-2 adds picks without changing the
  core's shape.
- Finding (warning, accepted): the e2e database is shared, so exact card assertions must be scoped by the group
  filter; the plan names it.
- Finding (warning, accepted): the navigation order is locked in a unit test and `e2e/sign-in.spec.ts`; both are in
  Phase 2's files.
- Finding (suggestion, accepted): read promotions from stored issues, not the forge (no extra call per page view).
- Test gaps checked: blocked keeps its column, `done_code` chip, carried/dropped hidden, unreadable project line.
