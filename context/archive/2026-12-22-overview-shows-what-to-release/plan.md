# Plan: overview-shows-what-to-release

## Goal
The Projects page, MCP and the CLI say the same thing about what waits for a release, from RF-1's facts.

## Out of scope
New forge reads, the rule itself (RF-2), inbox entries, the wider end-to-end pass (RF-4), dependencies (#373), a release.

## Approach
`OverviewRow` carries the facts (`freshness`) and one derived value, `unreleased`, in the shape MCP answers. One module
owns the count and the sentence; the row, the project page, the Deploys page and the CLI call it, so they cannot
disagree. Rejected: a second line beside #370's (the row is dense, and the roadmap asks for one source and one text);
computing the sentence on the server for the CLI (the CLI has its own language).

## Contract
```
unreleased: null (facts unknown, or no published release) | {
  prs: number | null, isLowerBound: boolean,
  items: number | null, isItemsLowerBound: boolean,
  packages: { name, released: string | null, current: string | null }[] | null,
  daysSinceRelease: number | null }
```
N = `prs` + bumped packages. It is a lower bound when `isLowerBound`, or when `packages` is null. Unknown `prs`: no N.
MCP adds, per project: `release.lastDeployAt`, `unreleased`, `autoDeploy` (null when unknown), `releaseDue`,
`releaseDueReasons`. No earlier field changes; `numbers.awaitingRelease` stays.

## Phase 1: The words (TDD)
- `src/adapters/deploy/unreleased-view.ts` (new): `getUnreleasedView`, `countUnreleasedChanges`; the sentence
  `describeUnreleasedChanges` in `describe-overview-row.ts`.
- `build-overview.ts`: `freshness` and `unreleased` on the row.
- `describe-overview-badges.ts`: release badge: due (warning), auto-deploy (muted), else as today.
- `overview-row.tsx`: the note, and the details rows after "release"; `messages/{en,pl}.ts`.
- The project page's header line and the Deploys page's count use the same module.
- Done when: the item's unit matrix for the note, badges and details is green in both languages.

## Phase 2: The "To release" view
- `src/overview/overview-tabs.ts` (new): tabs, counts, current, the shown rows (longest-waiting first).
- `app/(app)/projects/(list)/page.tsx`: `PageTabs`, `TabPanel`, `EmptyState`.
- Done when: unit tests of the tabs pass, unknown `view` included.

## Phase 3: MCP and the terminal
- `src/mcp/answers.ts`, the two tool descriptions, `cli/answer-schemas.ts`, `cli/render-views.ts`, `cli/run-cli.ts`.
- Done when: `toProjectAnswer` is tested for due, not due, auto-deploy, no release and unknown; the CLI prints the
  same sentence and accepts an answer without the new fields.

## Phase 4: End to end
- `e2e/to-release.spec.ts` (new) on its own server and database, fixtures in `e2e/fake-forge.ts`; the fixture of
  `release-status.spec.ts` gets a release. `CHANGELOG.md`, `README.md`.
- Done when: every gate is green, the new spec passes on repeated runs, and the evidence is looked at.

## Decisions (auto)
- Age under one day reads "for less than a day", since "0 days" says nothing. An unreadable publication time gives the
  sentence without an age.
- The CLI puts the sentence and, when due, the word "To release" in its Release cell. The other facts are in `--json`.
- An auto-deployed project shows "auto-deploy" also when it has no release: for it a missing release is no warning.
- The state's own waiting list leaves the screens but stays in the MCP answer (additive only).
- Tabs show only when at least one project is watched, as in the inbox.
- `isItemsLowerBound` is a flag of its own: the forge can cut the file list while the commit list is complete.
- The new e2e is a spec file of its own, not part of `overview.spec.ts`, whose worker database other specs fill.

## Progress
### Phase 1: The words
#### Automated
- [x] 1.1 Unit matrix of the note, badges and details, both languages — 040a427
### Phase 2: The "To release" view
#### Automated
- [x] 2.1 Unit tests of the tabs, the order and the fallback — 040a427
### Phase 3: MCP and the terminal
#### Automated
- [x] 3.1 `toProjectAnswer` matrix and the CLI's cell, older server included — 040a427
### Phase 4: End to end
#### Automated
- [x] 4.1 typecheck, lint, unit suite and build green — 040a427
- [x] 4.2 The new spec green on repeated runs, and the full e2e green — 040a427
- [x] 4.3 Evidence at 390 and 1280 px, light and dark, looked at (16 images in the evidence store, `overview-shows-what-to-release/01`…`04`) — 040a427
