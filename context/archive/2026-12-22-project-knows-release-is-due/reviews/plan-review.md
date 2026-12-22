# Plan review: project-knows-release-is-due

Grounding: 9/9 paths, 5/5 symbols.

- F1 (warning, fixed): the first draft read `process.env` inside `load-overview.ts`, so a wrong value would have broken
  every page at request time instead of stopping the app at start. It is read in `softure.config.ts`.
- F2 (warning, fixed): the first draft set the variable on the worker too, which builds no overview. Only the app gets it.
- F3 (note, accepted): the new fields reach no surface until RF-3, by the roadmap's own order.

Verdict: ready.
