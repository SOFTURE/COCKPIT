# Plan review: mcp-read-roadmaps

Verdict: approve with one fix applied.
- Contracts between phases hold: phase 2 only wires the pure functions of phase 1; phase 3 checks the wired route.
- The item's "one rule" holds: `loadRoadmapView`, `isPromotableItem`, `groupStatus`, `getRoadmapHref`,
  `splitRoadmapTitle` are called, never copied; no second loader.
- Read-only toward the forge: the list reads the database only; `get_roadmap` is the page's one file read (plus the
  promotion list for a queued roadmap, as the page does).
- Every test the item names is placed in a phase.

Findings:
1. (Warning, fixed) `get_roadmap` must check the project is watched before calling the loader, or a name of an
   unwatched repository reaches `findRepositories` lookups with no refusal code. Fix: the tool resolves the project in
   the overview rows first (as `get_project` does), then calls `readRoadmap` with the row's key.
