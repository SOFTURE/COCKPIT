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
- [ ] 1.1 Guard test red on the token workflow, green on the deploy-key one
- [ ] 1.2 Doctor clean on 0.46.0 (no `roadmap-sync-push`)
- [ ] 1.3 Gates green: typecheck, lint, test
- [ ] 1.4 Pull request CI green
