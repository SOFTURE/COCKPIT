# Research: release-pending-status

- `release_pending` is `{ items, since, sources }` or null; `sources` lists roadmap paths (context_state.py, 0.50.0).
- A step for after a release stays in `owner_queue_pending` until its items are released, then moves to `owner_queue` with
  `after_release: true`. COCKPIT reads only `owner_queue` for the inbox, so it is held without any rule of ours.
- Its label is `owner step (after release):`, which the row's title did not strip.
