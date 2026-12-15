# Plan: roadmap-sync-action

## Approach
Switch `worktree.cloudState` to `"action"`, add the installer's `roadmap-sync` workflow (checkout pinned to SHA),
let `ci.yml` be dispatched, and extend the skills-pin guard test to the new workflow. Then the doctor is clean.

## Phase 1: Roadmap sync workflow

- Files: `context/workflow.json`, `.github/workflows/roadmap-sync.yml`, `.github/workflows/ci.yml`,
  `tests/ci/context-doctor-pin.test.ts`.
- Mode: TDD (the guard test for the new workflow's pin fails first: the file is missing).
- Done when: the guard test is red without the workflow and green with it; typecheck, lint and test are green;
  `npx softure-skills doctor` exits 0 (no `roadmap-sync-missing`); the pull request's CI is green.

## Progress

> `- [ ]` pending, `- [x]` done. A phase ends with ` — <commit sha>` on its done items. Never rename items.

### Phase 1: Roadmap sync workflow

#### Automated
- [ ] 1.1 Guard test red without `roadmap-sync.yml`, green with it
- [ ] 1.2 `cloudState: "action"` set; `npx softure-skills doctor` exit 0
- [ ] 1.3 Gates green: typecheck, lint, test
- [ ] 1.4 Pull request CI green

#### Run checks after the merge
- [ ] 1.5 The first push to master runs `roadmap-sync` (pushes nothing while no item is archived and not done, or
  is refused by the ruleset until the owner's bypass exists)
