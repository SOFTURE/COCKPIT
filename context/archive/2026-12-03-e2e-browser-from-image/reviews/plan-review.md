# Plan review: e2e-browser-from-image

Verdict: approved (auto, autonomous mode).

| # | Severity | Finding | Decision |
|---|---|---|---|
| 1 | Warning | Pulling the image (about 2 GB) costs time on every run; it can be slower than the usual 20 to 40 s install. | Accepted: the pull comes from MCR, not the Ubuntu mirror, and removes the 9-minute tail; measured on the PR run. |
| 2 | Warning | A Playwright bump without a tag bump would make the job fetch the browser again. | Covered: `npx playwright install chromium` fetches only the browser (seconds) and the step warns with the tag to bump. |
| 3 | Suggestion | Running as root differs from the runner's user. | Kept: the job needs no user-specific path; Chromium runs without its sandbox by default. |
| 4 | Suggestion | The suites themselves grew from 13 to 20.5 min; that eats the headroom too. | Out of scope; reported to the coordinator. |
