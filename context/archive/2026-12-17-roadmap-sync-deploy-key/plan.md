# Plan: roadmap-sync-deploy-key

## Approach
Bump `@softure-ai/skills` to 0.46.0, set `worktree.syncPush: "deploy-key"`, replace `roadmap-sync.yml` with the
deploy-key workflow, and extend the guard test.

## Phase 1: Deploy-key roadmap sync

- Files: `package.json`, `package-lock.json`, `.github/workflows/ci.yml`, `.github/workflows/roadmap-sync.yml`,
  `context/workflow.json`, `tests/ci/context-doctor-pin.test.ts`, `AGENTS.md` (managed block, installer).
- Mode: TDD (the guard test fails on the token workflow).
- Done when: the guard test is red on the token workflow and green on the deploy-key one; typecheck, lint and test
  are green; `npx softure-skills doctor` exits 0 (no `roadmap-sync-push`); the pull request's CI is green.

## Progress

> `- [ ]` pending, `- [x]` done. A phase ends with ` — <commit sha>` on its done items. Never rename items.

### Phase 1: Deploy-key roadmap sync

#### Automated
- [x] 1.1 Guard test red on the token workflow, green on the deploy-key one: `npx vitest run tests/ci/context-doctor-pin.test.ts`
  3 failed on the token workflow, `npx vitest run tests/ci` 22 passed after — 1ab13e3
- [x] 1.2 Doctor on 0.46.0: `FAIL roadmap-sync-push` on the token workflow, `context/ contract OK` on the deploy-key one — 1ab13e3
- [x] 1.3 Gates green: typecheck, lint (language check included), tests/ci; the full suite runs in the PR CI — 1ab13e3
- [x] 1.4 Pull request CI green: PR #349 on 785ddc4, gates, e2e, deploy-dry-run, cli-package success (https://github.com/SOFTURE/COCKPIT/actions/runs/49969039482/job/154022464303);
  context-doctor failed there only on this unticked item
