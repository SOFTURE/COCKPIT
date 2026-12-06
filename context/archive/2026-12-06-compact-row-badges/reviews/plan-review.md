# Plan review: compact-row-badges

Verdict: approve (auto).

- The plan covers the owner's two asks for this change (fold the badges, keep them a shared standard) and leaves the
  sidebar to its own change.
- Finding (warning, accepted): folding removes visible text that e2e reads; keep the `data-*` state attributes on the
  hidden copies and move only the visual assertions to the summary. Applied in the plan's decisions.
- Finding (suggestion, accepted): the summary tone must not read green when nothing folded is done. `getSummaryTone`
  is unit-tested for that.
