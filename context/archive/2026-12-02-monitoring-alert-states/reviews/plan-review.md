# Plan review: monitoring-alert-states

Reviewed 2026-12-02 against change.md, research.md, the roadmap's binding tab spec and master 44c7750. Mode:
autonomous (decided, not asked).

## Findings
- F-1 (warning): the shared guard requires the logs data source, which the alerts read does not need; reusing it as is
  would hide alerts on a stack without Loki. Fixed: the guard is split, the logs check stays on the logs routes only.
- F-2 (warning): a rule whose query returns nothing reads `inactive`/`ok` at rule level; the "no data" state lives on
  its instances (`Normal (NoData)`). Fixed: the state also reads the instances.
- F-3 (warning): a firing fixture in a folder shared with other specs would turn their projects broken. Fixed: a new
  fixture project watched only by the monitoring spec.
- F-4 (suggestion): one history call per rule; bound it (limit 10, parallel) and let a refused one drop only that
  rule's history. Accepted.
- F-5 (suggestion): the third copy of the project-key lookup in a route file; extract it. Accepted.

## Decisions (auto)
- F-1..F-3 fixed in plan.md; F-4, F-5 accepted.
