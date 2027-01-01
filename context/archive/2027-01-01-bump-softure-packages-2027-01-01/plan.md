# Plan: bump-softure-packages-2027-01-01

## Approach
Raise `@softure-ai/deploy` and move every pin of it together: the SOFTURE/AI workflow commits, the CLI version and tools
image in `docker/server/deploy.sh`, and the version named in the generated files' headers. The existing pin guard in
`tests/deploy/production-stack.test.ts` proves it; the app's code does not change, so no new test is needed.

## Phase 1: Bump

- Files: `package.json`, `package-lock.json`, `.github/workflows/deploy.yml`, `.github/workflows/release.yml`,
  `Dockerfile`, `docker/prod/docker-compose.yml`, `docker/prod/hooks/lib.sh`, `docker/server/deploy.sh`,
  `tests/deploy/production-stack.test.ts`.
- Mode: test-after.
- Done when: the gates are green; the pull request merges only with every CI job green, `e2e` and `deploy-dry-run` included.

## Progress

> `- [ ]` pending, `- [x]` done. A phase ends with ` — <commit sha>` on its done items. Never rename items.

### Phase 1: Bump

#### Automated
- [x] 1.1 The lockfile resolves every `@softure-ai/*` package to the newest published version — 12804f57
- [x] 1.2 The pin guard fails with the old pins and passes with the new ones — 12804f57
- [x] 1.3 Gates green: typecheck, lint, test (256 files, 2198 tests) — 12804f57
- [x] 1.4 `npx softure-skills doctor` exit 0; no high or critical advisory — 12804f57
