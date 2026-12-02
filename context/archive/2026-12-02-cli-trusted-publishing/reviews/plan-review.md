# Plan review: cli-trusted-publishing

Verdict: approve (auto). The plan covers every requirement of npm trusted publishing named in `change.md` (npm
11.5.1+, `id-token: write`, the environment the publisher names, `repository.url`) and drops the token entirely. The
publish itself stays a separate, owner-approved run after the merge, as the project rules require. No findings.
