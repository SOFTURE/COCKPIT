# Research: overview-shows-what-to-release

Read on master 5a01768 (RF-1 #378, RF-2 #381 and #370 with its fix #380 included).

## How it works today
- `getReleaseFreshness(reads, key)` (`src/adapters/deploy/deploy-view.ts`) gives RF-1's facts from the stored deploy
  read; null is "could not be read". `getReleaseDue` (RF-2) already sets `releaseDue` and `releaseDueReasons` on
  `OverviewRow`, but the facts themselves do not reach the row, and no surface shows either.
- #370's line on the row (`describeAwaitingRelease`, `data-awaiting-release`) counts the items in the project's own
  `state.json` (`numbers.awaitingRelease`). The project page repeats the line in its header and the CLI shows
  "To release: N" in its Release cell. All three use a source other than RF-1's.
- The Deploys page counts `waiting.merged` = pull requests plus package-update pull requests. RF-3's number is pull
  requests plus bumped packages, so the two screens can differ (two bumps in one pull request).
- `CompactBadges` shows warning and danger badges in full and folds the others into `OK: N`.
- `/projects` reads no query yet. The inbox page has the tab pattern (`PageTabs`, a pure `buildInboxTabs`).
- `groupProjects` keeps the caller's order inside a group and leaves out empty groups.
- `formatCount(locale, forms, count)` picks a plural form with `Intl.PluralRules`; the CLI knows its locale but its
  `RenderContext` does not carry it.

## Unknown: does an older published CLI accept the new fields?
Yes. `cli/answer-schemas.ts` uses plain `z.object`, which drops keys it does not know; no answer schema is strict. The
other way round (a new CLI, an older server) needs the new fields to be optional. `--json` prints the parsed answer, so
a field missing from the CLI's schema would vanish from it: every new field has to be in the schema.

## Tests and fixtures touched
- `tests/overview/overview-badges.test.tsx`, `build-overview.test.ts`, `tests/mcp/answers.test.ts`,
  `tests/cli/run-cli.test.ts`, `tests/adapters/deploys-list.test.tsx`.
- `e2e/release-status.spec.ts` expects the sentence from `state.json`; its fixture has no release on the forge, so it
  needs one to keep its line.
- The specs of one worker share a database, so an exact tab count and the empty view need a server of their own: a
  worker-scoped `test.use({ isolatedServer })` gives a spec file its own worker.

## Risks
- A tab clicked while the page still hydrates can be lost (react#37321): the e2e waits for hydration first.
- The forge budget per scan is nearly full; this change reads only stored values.
