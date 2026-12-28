# Research: bump-softure-skills-0-53-0

- **Skills pins:** `package.json`, `.github/workflows/ci.yml` (context-doctor) and `.github/workflows/roadmap-sync.yml`
  name the skills version; all three move together (`tests/ci/context-doctor-pin.test.ts`).
- **State:** `softure-skills state` regenerates `context/state.json`; it changes only when an owner text holds an HTML
  comment.
- **Neighbour:** pull request #406 edits other lines of `package.json` and `package-lock.json` and leaves the skills
  package alone; whichever merges second is checked with `wt-merge-check.py`.
