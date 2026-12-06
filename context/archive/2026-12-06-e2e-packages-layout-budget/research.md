# Research: e2e-packages-layout-budget

## How the test spent its budget on 2026-12-01
- `scanUntilSettled` (`e2e/scan-until-settled.ts`) adds 40 s to the test's 30 s and presses Scan now until the four
  projects read as checked. On 2026-12-01 every `chromium` worker used one shared app server and database: other specs'
  scans ran on the same queue (a press joins a follow-up behind a running scan), and the scheduled scan ran too.
- After the scan the test reads the Packages page and measures rows at two widths (`expectStateInRightColumn`,
  `e2e/expect-row-state.ts`). Its box reads retry until the row has a layout; the header's end-of-scan refresh of other
  specs re-rendered the lists while it read. "The row has no layout yet" is that retry's last message at the test's
  timeout: the check started with almost no budget left, not on a row that never lays out.

## What changed since
- `bf99120` (2026-12-03, `e2e-stable-by-isolation`): one `next start` and one PGlite database per worker, and
  `SCAN_INTERVAL_MINUTES=off`. No other test scans, refreshes or changes the lists a test reads; this spec's scan
  waits only for its own worker's earlier scans.
- The spec holds the scan-progress poll after its scan (`holdScanRefresh`), so no refresh re-renders the rows it
  measures.
- The layout check already waits for the row itself before measuring (the status text first), as the issue asked.

## Measurements
- Local, full suite, `--workers=4`, two extra CPU-bound processes, master c8438d8: the test took 11.7 s of 70 s.
- CI, master c8438d8 (run 47598815471, job `e2e`): 18.8 s.
- Five full local runs under `--workers=4` (four with extra CPU load) passed with no failure (213 passed each).
- No `ci` run since 2026-12-01 failed in `packages.spec.ts` (the nine failed or re-run runs read job by job; see
  `context/archive/2026-12-06-e2e-sign-in-under-load/research.md`).

## What is left
Nothing in this repository: no code change.
