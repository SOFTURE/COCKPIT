# Research: e2e-browser-from-image

## Where the time goes
Run 47029456963 (master d57d9ab), job `e2e`, step `npx playwright install --with-deps chromium`:
- 03:40:57 start; `apt-get update` done 03:41:03.
- 03:50:10 `Fetched 34.6 MB in 9min 5s (63.6 kB/s)`: the system libraries for Chromium from
  `azure.archive.ubuntu.com` (runner image: Ubuntu 26.04 "resolute").
- 03:50:14 to 03:50:18: Chrome for Testing 159.0.8154.6 (chromium v1255), FFmpeg and the headless shell from
  `cdn.playwright.dev`: 4 s.
Attempt 2 of the same run: the whole step 20 s. Run 47022397031 (2ef0d02): 39 s.

So caching `~/.cache/ms-playwright` alone saves about 4 s: the slow, variable part is `apt` (`--with-deps`), which a
browser cache does not cover.

## Options
1. Cache the browsers, keep `install-deps`: still hits the mirror every run. Rejected.
2. Run the job in `mcr.microsoft.com/playwright:v<version>-noble`: Chromium and its libraries are in the image, no
   `apt`, no download. The image tag must follow `@playwright/test` (1.65.1 in package-lock.json; tag `v1.65.1-noble`
   exists on MCR). Chosen.
3. Raise `timeout-minutes` only: hides the cause. Kept only as a margin next to option 2.

## What the job needs from its machine
- `npm ci`, `next build`, `next start` on PGlite, the fake forge on 127.0.0.1: Node only (setup-node from `.nvmrc`).
- No Docker, no Postgres service, no git command (`git rev-parse` is only in `scripts/deploy-dry-run.sh`, another job).
- Playwright's Chromium runs without its sandbox by default (`chromiumSandbox: false`), so running as root in the
  container is fine; the image sets `PLAYWRIGHT_BROWSERS_PATH=/ms-playwright`.

## Version drift
When the nightly package update bumps `@playwright/test` before the image tag, the browsers in the image no longer
match. `npx playwright install chromium` inside the container then downloads only the browser (4 s from the CDN; the
libraries of the previous minor are in the image), so the job stays green and slow-proof; a step warning names the
tag to bump.

## Suite time
Not this change, but relevant to the headroom: the two suites took 6 + 7 min on 2ef0d02 and 9.5 + 11 min on d57d9ab.
