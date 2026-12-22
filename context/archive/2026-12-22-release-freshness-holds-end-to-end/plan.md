# Plan: release-freshness-holds-end-to-end

## Goal
Each case of the release rule is proven from the forge's answer to the row, MCP and the CLI; an upgraded database opens;
the deploy files of the batch run once before the server runs them.

## Out of scope
Product code, unless the matrix finds a defect. The release and the deploy. A full `deploy.sh deploy` in CI: it pulls the
release's image from the registry and starts from an SSH command.

## Approach
Two levels. The matrix runs in Vitest: a scripted forge, the real scan and adapter, a migrated database, the real row, MCP
endpoint and CLI, with a clock that stands still, so "just under 7 days" is one second and not a race. What only the built app can show
(its environment, its loaders, a database from an older version) is one e2e. Rejected: the whole matrix in Playwright, since
ten more projects on real time cannot hold the boundary and slow the suite for no extra proof.

## Phase 1: The matrix
Discipline: test-after (the code exists); each case is checked by breaking the rule.
- `tests/scan/release-freshness-matrix.test.tsx` (new): per case the forge's answers and the age of the release; expected:
  the row's note and badge, whether "To release" lists it, the MCP fields and the CLI's Release cell.
- Cases: one second under 7 days, exactly 7 days, zero changes, auto-deploy, automation only, packages only, a security
  fix, no release, a refused comparison, a threshold of 14 days on both sides.
- Done when (automated): the matrix is green, and fails when `>=` becomes `>`, when automation is counted and when an
  unread comparison counts as zero.

## Phase 2: The upgrade and the threshold in the built app
Discipline: test-after.
- `e2e/seed-previous-version.ts` (new): the projects with the reads v2026.12.22-2 stored.
- `e2e/release-upgrade.spec.ts` (new), on its own server with `RELEASE_DUE_DAYS=1`: before a scan Projects opens, says
  unknown and lists nothing under "To release", and MCP answers null; after one scan the facts are there and a release
  1.5 days old is due, which the default of 7 would not flag.
- Done when (automated): green on five runs in a row, and the full e2e is green.

## Phase 3: The deploy files run before the server runs them
Discipline: test-after.
- `scripts/deploy-dry-run.sh`: runs the shipped `deploy.sh` against the stack: `report` reads the app's tables as
  `softure_report`, takes an argument, runs twice, and refuses a write; `cleanup` as a dry run on a PATH without Node builds the helper image and
  reads `deploy.json` with the CLI inside it.
- Done when (automated): the script passes locally with Docker and in the job `deploy-dry-run`.

## Decisions (auto)
- Threshold in the e2e → 1 day: it turns the flag on where the default leaves it off, so an ignored setting fails.
- The role's refusal of a write is tested by a role that owns nothing trying `DELETE` with the read-only default switched
  off in the file, so the privileges are tested, not the session setting.
- `CHANGELOG.md` and `README.md` → unchanged: nothing a user sees changes.

## Progress
### Phase 1: The matrix
#### Automated
- [x] 1.1 The matrix is green and fails on each of the three broken rules — 6a61eab
### Phase 2: The upgrade and the threshold in the built app
#### Automated
- [x] 2.1 The new spec is green on five runs in a row — 1e235b8
- [x] 2.2 The full e2e is green — 1e235b8
### Phase 3: The deploy files run before the server runs them
#### Automated
- [x] 3.1 The dry run passes with the report and the helper image — 2f3dd00
- [x] 3.2 Gates green (typecheck, lint, test) — 2f3dd00
