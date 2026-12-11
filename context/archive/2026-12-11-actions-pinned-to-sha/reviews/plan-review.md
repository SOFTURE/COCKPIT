# Plan review: actions-pinned-to-sha

Verdict: approve (auto).

- The SHAs are the commits the `v4` tags point at today, so no action changes behaviour.
- The guard test covers every workflow file, also future ones; comment lines mentioning `uses:` are not matched.
- The CI run of the pull request itself executes the pinned checkout, setup-node and upload-artifact.
