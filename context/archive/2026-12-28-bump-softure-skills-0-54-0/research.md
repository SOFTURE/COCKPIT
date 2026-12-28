# Research: bump-softure-skills-0-54-0

- **Skills pins:** `package.json`, `.github/workflows/ci.yml` (context-doctor) and `.github/workflows/roadmap-sync.yml`
  name the skills version; all three move together (`tests/ci/context-doctor-pin.test.ts`).
- **State:** `context/workflow.json` has `worktree.cloudState: "action"`, so the new rule applies here: the branch must
  not change `context/state.json`.
- **Neighbours:** no other pull request is open.
