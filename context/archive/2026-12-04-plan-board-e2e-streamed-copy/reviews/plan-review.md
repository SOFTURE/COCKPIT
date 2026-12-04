# Plan review: plan-board-e2e-streamed-copy

Verdict: approve (auto).

- The cause is in the CI log: the second match sits inside `[id="S:0"]`, React's hidden streamed segment.
- Finding (warning, accepted): a `visible` filter would drop columns hidden with CSS below 1280 px, which the specs
  address on purpose; the plan excludes only `[hidden]` subtrees.
- Every Board locator goes through `e2e/plan-board.ts`, so one place fixes all plan specs.
