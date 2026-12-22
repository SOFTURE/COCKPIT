# Implementation review: review-round-8

Reviewed by the agents of round 9, who wrote none of these fixes. Verdict: approved; no important finding in them.

- A refusal by another owner's token still made a project without a state file read as "not readable", and the rate limit of
  the new read had no test (minor). **Decision:** fixed in `review-round-9`.
