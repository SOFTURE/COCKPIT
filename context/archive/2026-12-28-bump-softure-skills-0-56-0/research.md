# Research: bump-softure-skills-0-56-0

- **Skills pins:** `package.json`, `.github/workflows/ci.yml` (context-doctor) and `.github/workflows/roadmap-sync.yml`
  name the skills version; all three move together (`tests/ci/context-doctor-pin.test.ts`).
- **Open changes:** `context/changes/` and `context/backlog/` hold only their README on master, there is no queued
  roadmap and no active one, so the new checks have nothing to move or archive here.
- **This change:** with no active roadmap its own folder fails `change-not-archived` once it is `implemented`, so it
  is archived on the branch before the pull request opens.
- **Package diff 0.55.0 to 0.56.0:** the doctor, the roadmap skill, a comment in the release script, WORKFLOW and one
  sentence of the managed block. No workflow or config change is asked for.
- **Neighbours:** no other pull request is open.
