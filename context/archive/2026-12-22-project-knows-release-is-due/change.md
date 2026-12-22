---
change_id: project-knows-release-is-due
title: "The worth releasing rule"
status: archived
roadmap_item: RF-2
created: 2026-12-22
updated: 2026-12-22
archived_at: 2026-12-22
---

## Intent
Every overview row carries `releaseDue` and `releaseDueReasons`, computed by one rule with a configurable threshold.

## Context
> ### RF-2: The "worth releasing" rule
> - **Change ID:** `project-knows-release-is-due`
> - **Status:** ready
> - **Outcome:** every overview row carries `releaseDue` and `releaseDueReasons`, computed by one pure function: due when at
>   least the threshold (7 days by default, configurable) passed since the last release and there are unreleased changes;
>   never for an auto-deployed project, a project without a release or unknown facts.
> - **Prerequisites:** RF-1; #370 on master (its release status is the one this rule feeds)
> - **Rule:**
>   - inputs: the release's publication time, `prs`, `packages`, the auto-deploy mark, the threshold, now;
>   - reasons are codes in a fixed order: `security_fixes`, `softure_packages`; the words live in the message
>     dictionaries; empty while not due;
>   - it is information beside the project's status: it does not change the five statuses of FR-8, their order, the
>     unanswered count or the inbox.
> - **Touches (estimate):** a new rule file in `src/overview/`, `src/overview/build-overview.ts`,
>   `src/overview/load-overview.ts`, the threshold's reader (next to `src/scan/scan-interval.ts` in style), the deployment's
>   environment files and `README.md`, `tests/overview/**`.
> - **Size:** S
> - **Unknowns:**
>   - What did #370 name and store for its release status, and what of it does this rule replace? (owner: research;
>     blocks: no)
> - **Risk:** two rules for one question would make the row and the flag disagree; #370's own computation is replaced, not
>   kept beside this one.
> - **Tests:**
>   - unit, boundary with a fixed clock: one millisecond under 7 days is not due, exactly 7 days is due, 8 days is due;
>   - unit, changes: no changes, automation only, only items without pull requests → not due; one pull request → due; only
>     package bumps → due with `softure_packages`; a lower-bound count above 0 → due;
>   - unit, exclusions: auto-deploy, no release, unknown comparison, unreadable publication time → not due;
>   - unit, reasons: none, each alone, both in the fixed order, empty before the threshold even with a security fix;
>   - unit, threshold: default, a custom value, and an empty, non-numeric, zero or negative value as the scan interval
>     treats its own;
>   - unit, regression: the project status and the inbox's unanswered count are the same with and without a due release.
> - **Baseline:** no such rule on master; after: the matrix above green.
> - **PRD refs:** F-2, FR-7, FR-8
> - **Input:** context/changes/project-knows-release-is-due/change.md

The readings that bind this item are in `context/foundation/roadmap.md`, `## Order` ("#370" and "Decisions (auto)").

Findings from recording the roadmap (master 83ce40a, 2026-12-22; #370 was not merged yet):
- `src/status/project-status.ts` is the pattern: a pure function over facts, `now` and a threshold with a default; its five
  statuses stay as they are.
- `src/scan/forge-facts.ts` stores the release with `publishedAt` (full time); `OverviewRelease` in
  `src/overview/build-overview.ts` keeps only the day, and its `roadmap` source has no publication time.
- `src/drift/find-context-drift.ts` reads the state's "merged and waiting for a release" word; #370 changes how that word
  is treated, so check that the drift check still works.

## Constraints
- Owned files: src/overview/build-overview.ts and the new rule file.
- #370 (`inbox-release-status`) touches the same area: merge the main branch in and read its result first.
- Watched repositories are only read; no new forge permission; examples and fixtures are fictional.
- A gap in a SOFTURE package or in the skills is filed as an issue, never worked around.
- No release or deploy from this change.

## Notes
- `frame` skipped: the roadmap item was shaped and its problem confirmed the same day (#371).
- RF-3 reads `releaseDue` and `releaseDueReasons` from the overview row and gives the reason codes their words.

Archived 2026-12-22: every overview row says whether a release is due and why, by one rule with a configurable threshold.

## Roadmap handoff
- **Status:** done_code (waiting: release)
- **Done:** every overview row carries `releaseDue` and `releaseDueReasons`: 7 days (`RELEASE_DUE_DAYS`) since the last release and unreleased changes, never for auto-deployed projects or unknown facts
