# Research: e2e-stable-by-isolation

## How the e2e runs today
- `playwright.config.ts`: `fullyParallel`, retries 0; project `chromium` runs ~44 specs against ONE `next start`
  (port 3100) on ONE PGlite database (`e2e/prepare.ts`: migrations, owner, teammate, scheduled tasks, one MCP
  broadcast). `polish`, `slow-list`/`slow-workflows`, `refresh` have servers of their own.
- `JOBS_IN_APP_PROCESS=true`: the scan queue runs in the app; schedule `every: SCAN_INTERVAL_MINUTES` (15..60,
  `src/scan/scan-interval.ts`, `softure.config.ts`); the schedule also fires right at start.
- 31 specs press Scan now (`scanUntilSettled`, `pressScanNow`); each scan reads every watched project of the shared
  database (~80 by the end of the suite) from the fake forge. At a scan's end every open page re-renders
  (header refresh, CT-9); 12 specs hold it with `holdScanRefresh`.
- Tests import `test` from `@softure-ai/testing/playwright` (a random client address per test). The preset's eslint
  `fixtures` rule only restricts `@playwright/test`.
- Server actions: `sendFormAction`, `sendAnswer` and (PR #271) `confirmAndWait` wait for the action; nothing stops a
  bare click followed by `page.goto`/`reload` (answer.spec closure test, settings log out, others).
- Absolute origins: `cli.spec.ts` builds the MCP URL from `E2E_PORT`; other specs use `baseURL`. The fake forge
  (port 3101) is shared and keeps its state per repository; a repository is used by one spec only.
- 30 spec files are `mode: "serial"`, so their tests stay in one worker; the others are self-contained per test.

## Failures (CI, 2026-12-01..03)
See change.md: shared state (3 runs + 3 of the same order read), action before navigation (2), load timeouts (3),
request count (1).

## Options
1. Audit each spec for shared-database assumptions and hold refreshes everywhere: many one-off edits, the class
   stays open for every new spec.
2. Worker-scoped server and database (a Playwright worker fixture): tests of a worker run one after another, so no
   other test scans, refreshes or changes lists under them; scans read only the worker's projects (less load).
   Cost: 4 servers start (a few seconds each, in parallel).
3. Settle in-flight server actions (`next-action` POSTs) in a context fixture before `goto`/`reload`/`goBack`/
   `goForward`: closes the "navigation cancels the action" class for every spec.

## Risks
- A spec that relied on data another spec created: found by the runs (fresh database per worker).
- Port collision when a worker restarts: the fixture stops its server before the worker exits.
- Generic: worker-scoped app server and action settling belong in `@softure-ai/testing`; the fixtures lint rule
  should cover `@softure-ai/testing/playwright` (SOFTURE/AI issues).
