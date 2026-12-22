# Research: bump-softure-skills-0-50-0

- **Pins:** `package.json`, `.github/workflows/ci.yml` (context-doctor) and `.github/workflows/roadmap-sync.yml` name the
  skills version; all three move together.
- **State contract:** `skills/softure-doctor/references/state.schema.json` 0.50.0 against 0.49.0: `schema_version` 5,
  a required `release_pending` (`null`, or `items`, `since`, `sources`), `after_release` on owner entries, and no `word`
  kind any more.
- **Reader:** `src/state/state-schema.ts` accepts the literals 2, 3 and 4 only, so a v5 file is `state.invalid`. The
  same happened with version 3 (#212). zod drops unknown keys, so the new fields must be named to reach the stored state.
- **This repository:** the owner queue is empty and no owner step stands in the roadmaps, so there is nothing for
  `doctor --fix` to merge and no step to rewrite as `after release`.
- **Overlap:** pull request #375 (#370) reads waiting releases from `done_code` rows and the `(after release)` mark in the
  entry's text, both still present in a v5 state; it does not touch `state-schema.ts`.
