# Plan: db-template-setup

## Approach
Raise `@softure-ai/db` to `^0.1.19`, list one `globalSetup` file that exports `createTemplateSetup(config.modules)`,
delete the local workaround, and measure the slowest `createTestContext` under CPU load as in #332.

## Phase 1: Package template setup

- Files: `package.json`, `package-lock.json`, `vitest.config.mts`, `tests/support/test-template-setup.ts` (new),
  `tests/support/build-test-template.ts` (deleted).
- Mode: test-after (the existing guard `tests/test-template-ready.test.ts` covers the behaviour).
- Done when: the lockfile resolves 0.1.19; the guard test passes; under 2x CPU oversubscription the slowest
  `createTestDatabase` call stays well under the 10 s hook budget (about 1.4 s as in #332); gates green; doctor exit 0;
  the pull request's CI green on every job.

## Phase 2: Merge
- After #340's pull request merges: master merged in, CI green on every job, merge, master CI green on the merge commit.

## Progress

> `- [ ]` pending, `- [x]` done. A phase ends with ` — <commit sha>` on its done items. Never rename items.

### Phase 1: Package template setup

#### Automated
- [ ] 1.1 Lockfile resolves `@softure-ai/db` 0.1.19; one `globalSetup` entry with `createTemplateSetup`; local file deleted
- [ ] 1.2 Under 2x CPU oversubscription (4 busy loops on 4 cores), slowest `createTestDatabase` over the full run
- [ ] 1.3 Gates green: typecheck, lint, test
- [ ] 1.4 `npx softure-skills doctor` exit 0
- [ ] 1.5 Pull request CI green (gates, e2e, deploy-dry-run, cli-package, context-doctor)

### Phase 2: Merge
- [ ] 2.1 Merged after #340, master CI green on the merge commit
