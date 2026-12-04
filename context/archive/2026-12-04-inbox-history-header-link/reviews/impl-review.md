# Implementation review: inbox-history-header-link

Verdict: approve (auto).

## Checked
- Drift from plan: one addition. The theme's header puts actions under the description, while the owner asked for the
  link level with the header on the right; `PageLayout` got `actionsPlacement="title-row"` (shared, opt-in, default
  unchanged) and the gap is filed as SOFTURE/AI#1652. The plan's layout spec was updated.
- Every screen with a link action now uses the shared `ActionLink`; a test fails on a second definition.
- `?view=answered` redirects before any data is loaded; `/inbox/history` keeps the sidebar's Inbox active.
- E2E uses the shared helpers (`expectLayout`, `expectNoSidewaysScroll`, `expectTouchTarget`, `holdScanRefresh`); no
  sleeps, retries or one-shot box reads.
- Language scan: no non-English text outside message dictionaries and `context/`.

## Findings
None.
