# Research: empty-roadmap-is-no-read-error

- `buildRoadmapView` (`src/roadmap/build-roadmap-view.ts`) falls back to the state's items with `no_items` whenever the
  parsed file gives no ID. `parseRoadmap` says nothing about the table itself, so an empty one and a missing one look the same.
- `parseChecks` reads the owner sections independently of the table: the four done steps are parsed and listed also in
  the fallback. The 0 comes from `ChecksSection` (`src/roadmap/roadmap-view.tsx`), whose number counts open steps only.
- The table's shape is a contract (WORKFLOW §5): first column `ID`, last column `Status`, then the separator row.
- `get_roadmap` (`src/mcp/roadmap-reads.ts`) and the CLI answer from the same view: `fallback` becomes null and
  `sizeTally` is given instead of null. No shape changes.
- `ItemsSection` already says "This roadmap lists no items." when there are none.
