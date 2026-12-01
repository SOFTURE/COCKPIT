# Implementation review: production-version-from-cut-releases

Verdict: approve (auto). The diff matches the plan: `getRunTag` takes the release tags and accepts a run's ref only
when it is a release tag or the run came from a published release; the deploy workflow gains the pinned `report`
job of `examples/deploy.yml`. Tests were seen red first and cover the cut-release run, a branch-dispatched run, the
report job and the pin count. No findings.
