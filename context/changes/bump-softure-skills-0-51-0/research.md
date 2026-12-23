# Research: bump-softure-skills-0-51-0

- **Pins:** `package.json`, `.github/workflows/ci.yml` (context-doctor) and `.github/workflows/roadmap-sync.yml` name the
  skills version; all three move together (`tests/ci/context-doctor-pin.test.ts`).
- **Checkout:** every workflow already pins `actions/checkout` to 11d5960a (v4.4.0); nothing to change.
- **`migrations`:** already an object with `dir`, `pattern` and `regenerate`.
- **Bare `npx softure-skills`:** the PRD, the shape notes, comments in `src/doctor`, `src/overview` and
  `tests/overview`, and the texts COCKPIT gives other projects: three messages per language and the repair issue
  (`src/forge/issues.ts`). Archived roadmaps and changes are history. The CI log lines in `e2e/fake-forge.ts` and
  `tests/doctor/parse-failure-codes.test.ts` are sample input, not instructions.
