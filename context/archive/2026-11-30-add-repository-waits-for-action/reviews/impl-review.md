# Implementation review: add-repository-waits-for-action

Verdict: approve (auto).

- Matches the plan: only `e2e/submit-repository.ts` changes; every caller keeps its exact result assertion.
- Evidence: before the change, a probe on the same helper timed the Add action locally under `--workers=4` (88 adds):
  median 831 ms, max 3124 ms to the end of the answer, with the body streaming well after the headers. A CI runner
  has fewer cores, so more than 5 s is expected there; the helper no longer budgets it.
- After the change: e2e 137/137 locally with `--workers=4` (5.8 min).

## Findings
1. Suggestion, `waitForResponse` uses the page's default timeout (30 s, the test's own budget): a hung action still
   fails the test with a named wait. Accepted, no change.
2. Warning, PR CI after merging master: `answer.spec.ts` timed out in the helper's wait for the action. The page
   snapshot showed the Repository field empty and the list unfiltered: the text was typed before hydration and the
   required field blocked the submit, so no action was sent. Fixed in the helper (`waitForHydration`, `toHaveValue`);
   e2e 140/140 locally with default workers and 140/140 with `--workers=4`.
