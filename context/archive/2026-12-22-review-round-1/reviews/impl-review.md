# Implementation review: review-round-1

Reviewed by the four agents of round 2, who wrote none of these fixes. Verdict: approved once their findings on these
fixes were fixed in `review-round-2`.

- One regression (important): an answer whose claim stayed was shown as sending for good. **Decision:** fixed in round 2.
- One incomplete fix (important): more parsers of repository text were quadratic. **Decision:** fixed in round 2.
- The other fixes held under attack; the new tests fail without them (29 cases red on the previous master code).
