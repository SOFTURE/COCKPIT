# Research: project-knows-release-is-due

Read on master bccbba7 (2026-12-22): RF-1 (#378) and #370 (#375, #380) are merged.

## The facts
- `getReleaseFreshness(reads, key)` (`src/adapters/deploy/deploy-view.ts`) gives `autoDeploy` and `release`, which is
  `unknown`, `none` or `published` with `publishedAt` and `unreleased` (`pullRequests` with `hasSecurityFix`, `items`,
  `packages`). Null, at every level, means "could not be read". `BuildOverviewInput.adapterReads` already carries the
  stored reads, so the row needs no new query and no forge request.
- `pullRequests` already leaves out automation and package updates; a roadmap item is a pull request too.

## Unknowns answered
- **What did #370 name and store, and what does this rule replace?** `OverviewNumbers.awaitingRelease` (`items`, `since`,
  `ageDays`), derived from the project's state in `src/state/release-status.ts`. It stores nothing and decides nothing: there
  is no threshold and no "due" in it, so this item replaces nothing. It is the data behind the row's line, which RF-3
  moves to RF-1's facts.
- **Does the drift check still work after #370?** Yes: `find-context-drift.ts` reads the same `getAwaitingRelease`, and
  `buildOverview context drift` covers it. This item does not touch it.

## Affected surface
- `buildRow` in `src/overview/build-overview.ts` is the only builder of a row; `src/overview/load-overview.ts` is its only
  caller outside tests, and only the app process runs it (screens and MCP), never the worker's scan.
- `toProjectAnswer` (`src/mcp/answers.ts`) picks its fields by name, so new row fields do not reach MCP before RF-3.
- `getProjectStatus` takes its facts by name; the new fields are not among them.
- `getScanIntervalMinutes` is the pattern for the setting: missing or empty reads the default, any other bad value throws
  while `softure.config.ts` loads, so the app does not start.
- Optional variables reach the server through `app-vars` in `deploy.yml`; compose names them with a default. No workflow
  change is needed.

## Risks
- A partly unread comparison must not read as "no changes" or as a due release: null is handled before any count.
- `publishedAt` is only checked for being non-empty, so an unparsable time has to be handled by the rule.
