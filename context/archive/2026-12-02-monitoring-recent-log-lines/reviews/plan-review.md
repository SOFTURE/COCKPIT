# Plan review: monitoring-recent-log-lines

Reviewed 2026-12-02 against change.md, research.md, the roadmap's binding tab spec and master a8cfbda. Mode:
autonomous (decided, not asked).

## Findings
- F-1 (warning): copying MON-1's route checks into a second route would duplicate the guard (session, watched,
  Grafana, data source, folder). Fixed in the plan: one shared guard both routes call; MON-1's tests stay green.
- F-2 (warning): an unbounded message (stack trace) would bloat the answer every minute. Fixed: cut at 2,000
  characters on the server, marked as cut; unit-tested.
- F-3 (warning): frame field names differ between Grafana's legacy and data-plane log frames. Fixed: read by name,
  both spellings, unit-tested; anything else is `invalid_answer`.
- F-4 (suggestion): the e2e refresh check must use Playwright's clock, never a real 60 s wait (ultra-stable rule).
  Accepted.
- F-5 (suggestion): the external Grafana link is a private helper; the UI-standard rule asks for a shared part.
  Accepted (plan 1.3).

## Decisions (auto)
- F-1..F-3 fixed in plan.md; F-4, F-5 accepted.
