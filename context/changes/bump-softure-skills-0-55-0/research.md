# Research: bump-softure-skills-0-55-0

- **Skills pins:** `package.json`, `.github/workflows/ci.yml` (context-doctor) and `.github/workflows/roadmap-sync.yml`
  name the skills version; all three move together (`tests/ci/context-doctor-pin.test.ts`).
- **Checkout:** the `context-doctor` job uses `actions/checkout` with no `with:` block, so its depth is 1 and the
  merge commit's first parent is missing. It needs `fetch-depth: 2`.
- **State:** `context/workflow.json` has `worktree.cloudState: "action"`, so both 0.55.0 rules apply here.
- **0.54.0:** already on master (#411), so its steps need no repeat.
- **Neighbours:** no other pull request is open.
