# Implementation review: release-pending-status

Reviewed by the session that wrote the change.

- Kept: between a deploy and the project's own settling commit, a schema 5 step stays in `owner_queue_pending`; it shows
  once the project settles the release, which its rules do right after the deploy's checks.

Verdict: approved.
