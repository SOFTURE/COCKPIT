# Plan: e2e-browser-from-image

## Approach
Run the `e2e` job of `.github/workflows/ci.yml` in `mcr.microsoft.com/playwright:v1.65.1-noble`, replace
`npx playwright install --with-deps chromium` with `npx playwright install chromium` (a no-op when the image matches,
a 4 s browser download when it does not) plus a warning when the image falls behind `@playwright/test`, and raise the
job's limit from 30 to 40 minutes as a margin.

## Key decisions
- Container, not a browser cache: research.md shows the time is in `apt`, which a cache of `ms-playwright` misses.
- The tag is written in the workflow (the `container.image` key cannot read `env` or a file); the drift is caught by
  the warning step, not by a red job.
- 40 minutes: the slowest green run so far took 22 min, the two suites alone 20.5 min.

## Phase 1: e2e in the Playwright image
- Files: `.github/workflows/ci.yml`.
- Mode: test-after (CI configuration; the CI run on the pull request is the test).
- Done when: the PR's `ci` run is green in all jobs; the `e2e` job's browser step takes under 30 s and no `apt` runs
  in it; master CI on the merge commit is green.

## Progress

> `- [ ]` pending, `- [x]` done. A phase ends with ` — <commit sha>` on its done items. Never rename items.

### Phase 1: e2e in the Playwright image

#### Automated
- [ ] 1.1 Workflow parses (YAML) and the language scan is clean
- [ ] 1.2 PR `ci` green in every job; e2e browser step under 30 s with no apt
- [ ] 1.3 Master `ci` green on the merge commit
