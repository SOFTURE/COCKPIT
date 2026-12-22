# Plan review: actions-deploys-are-not-auto-deploy

- A hosted site with an Actions job that only reads production secrets must stay auto-deployed: the platform wins unless a
  deployment on a release tag is newer. Accepted, tested.
- A new Actions deployment has no status, and so no link, for a moment: it is skipped instead of failing the read. Accepted.
- The platform path must cost no extra request. Accepted: the releases are read only when Actions wrote a deployment.

Verdict: ready.
