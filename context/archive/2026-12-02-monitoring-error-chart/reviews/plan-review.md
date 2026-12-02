# Plan review: monitoring-error-chart

Reviewed 2026-12-02 against change.md, research.md, the roadmap's binding tab spec and master 29854fc. Mode:
autonomous (decided, not asked).

## Lenses
- Scope: matches MON-1; MON-2/MON-3 sections are not started; the tab is ready for them (one client part per section).
- Contracts: route answer schema shared by server and client; namespace from the stored health read, as the scan's
  log count uses it.
- Security: session check before any read, 404 for an unwatched project, code-only failures (NFR-6); the token stays
  server-side.
- Tests: every spec test requirement mapped (query bodies, gaps, failure codes, tab visibility, route refusals, e2e both
  windows + empty state).
- Deploy: the app now needs the Grafana names; without them the tab is simply hidden, so a deploy without them is safe.

## Findings
- F-1 (warning): the plan first planned a `sum by (level)` query; the label does not exist on the owner's Loki.
  Fixed in the plan: two refIds in one request.
- F-2 (warning): a refresh at 60 s in e2e must not wait 60 real seconds (ultra-stable rule). Fixed: Playwright's clock
  (`page.clock`) drives the interval.
- F-3 (suggestion): `LineChart` lacks hour ticks; compose from primitives and file the gap in SOFTURE/AI. Accepted.

## Decisions (auto)
- F-1, F-2 → fixed in plan.md. F-3 → accepted, issue filed during implementation.
