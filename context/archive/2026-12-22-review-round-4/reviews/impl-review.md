# Implementation review: review-round-4

Reviewed by the agents of round 5, who wrote none of these fixes. Verdict: approved once their findings are fixed in
`review-round-5`, which merges after this change.

- The release drift flag still fired wrongly when a row merged after the release (important): the state's date does not
  mean what the fix assumed. **Decision:** fixed in round 5; until then the flag can show too much, where before it never
  showed.
- The put-off rule missed the release word (important, there before round 4). **Decision:** fixed in round 5.
