---
change_id: release-freshness-holds-end-to-end
title: "Proven from scan to screen, ready to release"
status: archived
roadmap_item: RF-4
created: 2026-12-22
updated: 2026-12-22
archived_at: 2026-12-22
---

## Intent
One scan-to-screen test matrix proves the rule, and the batch is ready for its release.

## Context
> ### RF-4: Proven from scan to screen, ready to release
> - **Change ID:** `release-freshness-holds-end-to-end`
> - **Status:** ready
> - **Outcome:** one matrix runs each case of the rule through a real scan, the overview, MCP and the CLI; the batch's test
>   gaps are closed; COCKPIT is ready for the one release and deploy the owner ordered.
> - **Prerequisites:** RF-3
> - **Touches (estimate):** `tests/**`, `e2e/**`, `README.md`, `CHANGELOG.md`; product code only for a defect the matrix
>   finds.
> - **Size:** S
> - **Unknowns:** none: the cases are fixed below, and the release is the coordinator's step.
> - **Risk:** last because it needs every part; a defect found here is fixed here, never by loosening a test.
> - **Tests:**
>   - the matrix, each case from fake-forge answers through the scan to the row, the MCP answer and the CLI: just under
>     7 days, exactly 7 days, zero changes, auto-deploy, automation commits only, package bumps only, a security fix, no
>     release, a failed forge read, a custom threshold;
>   - an upgrade: a database with adapter reads stored by the version in production opens the overview, and the next scan
>     fills the new facts;
>   - a review of what RF-1 to RF-3 and #370 left untested, with the missing tests added;
>   - the full e2e suite green on repeated runs, none flaky, then every `ci` job green on the pull request and on master.
> - **Release:** the coordinator closes and archives the roadmap, then runs one release and deploy for the whole batch (the
>   owner's order in the header). After it the run checks production itself: the build's health endpoint names the new
>   version, a scan completes, and `get_overview` returns the new fields.
> - **Baseline:** the rule is covered per part only; after: the matrix green in CI on master.
> - **PRD refs:** F-4, FR-9, NFR-1, NFR-2
> - **Input:** context/changes/release-freshness-holds-end-to-end/change.md

The readings that bind this item are in `context/foundation/roadmap.md`, `## Order` ("#370" and "Decisions (auto)").

Findings from recording the roadmap (master 83ce40a, 2026-12-22; #370 was not merged yet):
- `e2e/fake-forge.ts` and `e2e/fake-forge-server.ts` answer the forge in the e2e; `e2e/overview.spec.ts`,
  `e2e/mcp.spec.ts` and `e2e/cli.spec.ts` cover the three surfaces.
- The owner's standing test order: before a release, test the whole batch end to end, add the missing tests, archive the
  roadmap, then release.
- The release itself is not part of this change: the coordinator runs it for the whole batch.

## Constraints
- Owned files: tests and e2e; product code only for a defect the matrix finds.
- #370 (`inbox-release-status`) touches the same area: merge the main branch in and read its result first.
- Watched repositories are only read; no new forge permission; examples and fixtures are fictional.
- A gap in a SOFTURE package or in the skills is filed as an issue, never worked around.
- No release or deploy from this change.

## Notes

Archived 2026-12-22: the release rule is proven from the forge to every surface, on an upgraded database and on the
production stack; no defect found.

## Roadmap handoff
- **Status:** done_code (waiting: release)
- **Done:** one matrix proves the release rule from the forge through the scan to the row, MCP and the CLI; an e2e opens a database the previous version filled; the deploy dry run runs the server's report role and helper image
