# Research: release-freshness-holds-end-to-end

Read on master 4bab040: RF-1 (#378), RF-2 (#381), RF-3 (#382), #370 with its fix, and the package bump (#373).

## How it is tested today
- The parts are covered alone: the adapter (`tests/adapters/release-freshness.test.ts`), the rule
  (`tests/overview/release-due.test.ts`), the words (`tests/overview/unreleased.test.tsx`), the MCP fields
  (`tests/mcp/answers.test.ts`), the CLI's cell (`tests/cli/run-cli.test.ts`).
- `e2e/to-release.spec.ts` runs scan, screen, MCP and CLI for four projects: due, fresh, auto-deploy, never released.
- Every one of these starts from hand-written facts or from four healthy projects. Nothing proves from the forge's answer
  to the three surfaces: the boundary, zero changes, automation only, packages only, a refused comparison.
- `RELEASE_DUE_DAYS`: its reader and the compose line are tested, not that the running app follows it.

## The upgrade
- v2026.12.22-2, the version in production, stores the deploy read as `{ production, last, waiting }`, without
  `freshness`, and `absent` for a library. No migration ran since. `deployStateSchema` keeps `freshness` optional and
  `getReleaseFreshness` answers null; a unit test covers the parse, nothing opens the app on such a database.

## The rest of the batch since v2026.12.22-2
- Statement coverage of the touched folders is 93%. What unit tests miss there (the loaders, the Deploys rows with added
  secrets, `cli/bin.ts`) the e2e runs. No gap in #370, RF-1, RF-2 or RF-3 beyond the ones above.
- #373, `@softure-ai/deploy` 0.7.24:
  - `tests/deploy/report-role.test.ts` feeds the role's SQL to PGlite. No test runs `deploy.sh report` itself: psql in the
    `postgres` container, `PGOPTIONS`, the login over the local socket, `POSTGRES_USER` from `.env.prod`.
  - The helper image `softure-deploy-tools-cockpit:0.7.24-pg16` is first built on the server, during a release.
  - `scripts/deploy-dry-run.sh` (job `deploy-dry-run`) starts the production stack but never runs `deploy.sh`.
- #373, the other packages: the unit suite, the build and the e2e run on them.

## Risks
- The dry run must not touch another stack: `deploy.sh` takes the project name from the compose file (`cockpit`), so the
  dry run has to override it with `COMPOSE_PROJECT_NAME`.
- An isolated e2e server's port follows the worker's index, so a second spec with its own server is safe.
