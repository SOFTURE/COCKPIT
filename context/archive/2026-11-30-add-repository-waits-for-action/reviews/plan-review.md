# Plan review: add-repository-waits-for-action

Verdict: approve (auto).

## Findings
1. Warning, a spec that expects a refusal (`failed` state) also goes through the helper: the action answers then too,
   and the button turns idle the same way, so the wait holds for both outcomes. Accepted, no change.
2. Suggestion, the response filter must not catch another server action on the page (the repository list refresh, the
   group forms): the helper registers the wait right before its own click, and those actions are only sent on their
   own clicks. Accepted, no change.
3. Suggestion, a generic "submit a form action and wait for its render" helper belongs in `@softure-ai/testing`; file
   it in SOFTURE/AI if no issue covers it. Accepted.
