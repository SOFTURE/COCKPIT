# Research: bump-softure-skills-0-52-0

- **Skills pins:** `package.json`, `.github/workflows/ci.yml` (context-doctor) and `.github/workflows/roadmap-sync.yml`
  name the skills version; all three move together (`tests/ci/context-doctor-pin.test.ts`).
- **Install scripts:** the same two workflow steps are the only ones that set `npm_config_ignore_scripts`; the flag
  replaces it, so both `env:` blocks go.
- **Doctor:** no roadmap is active or queued, so no archived item is unsettled and `archive-handoff-missing` has
  nothing to report here.
- **roadmap-sync:** runs only on master, so its proof is the run on the merge commit.
