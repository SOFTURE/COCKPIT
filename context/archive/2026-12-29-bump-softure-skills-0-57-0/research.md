# Research: bump-softure-skills-0-57-0

- **Skills pins:** `package.json`, `.github/workflows/ci.yml` (context-doctor) and `.github/workflows/roadmap-sync.yml`
  name the skills version; all three move together (`tests/ci/context-doctor-pin.test.ts`).
- **Queued roadmaps:** there is no `context/foundation/roadmaps/` and no active roadmap, so no carried entry exists for
  the new check to name.
- **This change:** with no active roadmap its own folder fails `change-not-archived` once it is `implemented`, so it
  is archived on the branch before the pull request opens.
- **Package diff 0.56.0 to 0.57.0:** the doctor and its state script, the roadmap skill and one sentence of the managed
  block. No workflow or config change is asked for.
- **Neighbours:** no other pull request is open.
