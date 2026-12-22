---
change_id: scan-reads-release-freshness
title: "Release freshness facts per project"
status: archived
roadmap_item: RF-1
created: 2026-12-22
updated: 2026-12-22
archived_at: 2026-12-22
---

## Intent
The scan stores each project's last release, last production deploy and what is merged but not released.

## Context
> ### RF-1: Release freshness facts per project
> - **Change ID:** `scan-reads-release-freshness`
> - **Status:** ready
> - **Outcome:** (foundation) after a scan COCKPIT knows, for every watched project: the last release (tag, publication
>   time), the last production deploy (time, result), the pull requests and roadmap items merged since that release without
>   automation, the `@softure-ai/*` packages whose version on master differs from the release's, whether a security fix is
>   among them, and whether the project deploys itself on merge.
> - **Unlocks:** RF-2 (the rule reads these facts), RF-3 (the screens and MCP show them).
> - **Prerequisites:** — (if #370 also changes the deploy adapter, it merges first)
> - **Facts:**
>   - the last release is the newest published one that is neither a draft nor a prerelease, the same one the overview
>     shows; a project that has releases but no deploy workflow (a library) has its changes counted too;
>   - automation is left out: direct pushes, the roadmap-sync commits, and pull requests titled `docs(roadmap)`; the
>     package-update routine's pull requests are counted as packages only;
>   - an unreleased package is `name`, `released` and `current`; a package added or removed since the release has a null on
>     its missing side;
>   - a comparison the forge cut short keeps its lower-bound flag;
>   - reads stored before this change still show (optional fields, no failed parse).
> - **Touches (estimate):** `src/adapters/deploy/deploy-state.ts`, `read-deploy.ts`, `read-waiting.ts`,
>   `merged-changes.ts`, `read-platform-deploys.ts`, `src/adapters/packages/read-packages.ts` (its lockfile reader is
>   shared, not copied), `tests/adapters/**`, `e2e/fake-forge.ts`. No migration expected (adapter reads are JSON).
> - **Size:** M
> - **Unknowns:**
>   - Which source counts merged roadmap items best: the state's rows that wait for a release, or the changes archived
>     since the tag? (owner: research; blocks: no)
>   - Do these facts fit the deploy adapter, or a separate one, given projects without a deploy workflow? (owner:
>     research; blocks: no)
> - **Risk:** first because a wrong count misleads everything after it; every extra forge read runs for every project on
>   every scan.
> - **Tests:**
>   - unit, merged changes: merge commits and squash commits; a `docs(roadmap)` pull request, a roadmap-sync commit and a
>     direct push are left out; a package-update pull request is counted only as packages; only automation gives 0; a
>     comparison cut short gives the lower bound; a security title is recognised and "insecurity" is not;
>   - unit, packages: bumped, unchanged, added, removed, no lockfile at the tag, no lockfile at all;
>   - unit, project kinds: hosting platform, deploy workflow on push to the main branch, deploy workflow on a release, a
>     library with releases only, no release at all, newest release is a draft or a prerelease;
>   - unit, failures: each new read refused, missing or invalid leaves only its own fact unknown; a rate limit stops the
>     scan as today; a value stored by the previous version still parses;
>   - a test counts the forge requests of one project's scan and asserts the ceiling, so NFR-2 (30 projects under 20% of
>     the hourly limit) holds;
>   - `tests/forge/no-other-writes.test.ts` stays green: reads only.
> - **Baseline:** today a pull request count for projects with a deploy workflow only; after: the unit matrix above, and
>   the forge requests per project before and after written in the change.
> - **PRD refs:** F-1, FR-3, FR-17, NFR-2, NFR-5, NFR-7
> - **Input:** context/changes/scan-reads-release-freshness/change.md

The readings that bind this item are in `context/foundation/roadmap.md`, `## Order` ("#370" and "Decisions (auto)").

Findings from recording the roadmap (master 83ce40a, 2026-12-22; #370 was not merged yet):
- `src/adapters/deploy/read-deploy.ts`: a project without `deploy.yml`, or whose workflow never ran, goes to
  `readPlatformDeploys`; without forge deployments either, the adapter answers `absent`, so a library's changes are not
  counted today. Runs carry `event`, which tells a push-triggered deploy from a release one.
- `src/adapters/deploy/read-waiting.ts` compares `<tag>...<main branch>` and flags a lower bound when
  `commits.length < ahead_by`. `merged-changes.ts` walks the first parents and reads only the first line of a message; a
  merge commit carries the pull request's title in its body, which the automation and security filters need.
- `getReleaseTag` skips drafts but not prereleases, while the overview's release comes from `releases/latest`, which skips
  both: the two can name different releases.
- `src/adapters/packages/packages-state.ts` already defines the routine's title and branch patterns
  (`UPDATE_TITLE_PATTERN`, `UPDATE_BRANCH_PREFIX`) and `PACKAGE_SCOPE`; reuse them.
- roadmap-sync pushes its commits straight to the main branch (`.github/workflows/roadmap-sync.yml`), so they name no pull
  request; `docs(roadmap)` changes can also arrive as pull requests.
- `@softure-ai/skills` 0.49.0, `context_state.py`: `active_roadmap.items` leaves out every `done` and `done_code` row, so
  the items waiting for a release appear only in the derived owner entry `release: <IDs> merged and waiting for a
  release`, the entry #370 takes out of the inbox and whose format is about to change; rows of a roadmap archived before
  its release have to be checked too. The other candidate is what the comparison itself shows: the changes archived
  (`context/archive/<date>-<change-id>/`) since the tag, with their `roadmap_item`. `wt_release.py` decides by the same
  signal: whether the archived change folder is in the tag's tree.

## Constraints
- Owned files: src/adapters/deploy/**, src/adapters/packages/read-packages.ts.
- #370 (`inbox-release-status`) touches the same area: merge the main branch in and read its result first.
- Watched repositories are only read; no new forge permission; examples and fixtures are fictional.
- A gap in a SOFTURE package or in the skills is filed as an issue, never worked around.
- No release or deploy from this change.

## Notes
- `frame` skipped: the roadmap item was shaped and its problem confirmed the same day (#371).
- Forge requests of one project's scan with every adapter, before → after (`tests/scan/scan-forge-requests.test.ts`, bumped
  packages waiting for a release): deployed app 16 → 16, library 15 → 17. NFR-2 for 20 apps and 10 libraries: 980 an hour
  of the 1000 allowed.
- RF-2 and RF-3 read the facts with `getReleaseFreshness(reads, key)` (`src/adapters/deploy/deploy-view.ts`); null means no
  scan has stored them or the read failed.

Archived 2026-12-22: every scan stores each project's last release, last production deploy, unreleased pull requests,
roadmap items and SOFTURE packages, and whether a merge deploys it.

## Roadmap handoff
- **Status:** done_code (waiting: release)
- **Done:** every scan stores each project's last release, last production deploy, what is merged but not released, and whether a merge deploys it; at most two more forge requests per project
