# Plan review: scan-reads-release-freshness

- F1 (warning, fixed): the plan's first draft let the adapter choose the release from the list; a "latest" set by hand on
  the forge would differ from the overview. It takes the scan's answer instead.
- F2 (warning, fixed): remembering file reads for the whole project scan would break the state's second read after a
  refusal (another token answers it). Only the adapters get the remembering client.
- F3 (warning, fixed): skipping the lockfiles on "not among the changed files" is wrong for a tag the main branch does
  not contain, since the comparison starts at the merge base. It needs `behind_by` 0 and an uncut list.
- F4 (accepted): a rollback to the previous version reads a value without a last deploy as unknown until its next scan.

Verdict: ready.
