# Plan review: master-reuses-green-pr-result

- Equal trees do not prove that the tested merge was that tree: the head must also hold master as it was at the merge.
  Accepted, tested.
- A result that was green only on a rerun hides a flaky test, which the second run on master used to show: only a first
  attempt is reused. Accepted, tested.
- A red or failed `context-doctor` must not skip the others, or required checks would pass untested. Accepted, tested.
- A pull request from a fork is refused, whatever its run says. Accepted, tested.

Verdict: ready.
