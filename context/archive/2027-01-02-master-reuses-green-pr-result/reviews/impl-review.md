# Implementation review: master-reuses-green-pr-result

- Drift from the plan: none.
- Fixed in review: a failed Node setup for the decision would have turned a green doctor red; it now only leaves the
  decision without an answer.
- The token is read only, and its job installs nothing from the repository.
- The workflow itself is part of the compared tree, so a pull request cannot pass with one workflow and merge another.
- What is lost: the second run of the same tree on master, which could show a flaky test.

Verdict: approved.
