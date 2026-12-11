# Plan review: pglite-0-6

Verdict: approved, no findings.

- The peer range of `@softure-ai/db` 0.1.18 admits 0.6, and `drizzle-orm` 0.45.4 takes PGlite as an optional peer, so a
  single deduped 0.6.3 resolves; nothing else in the tree pins PGlite.
- The app uses PGlite only through `@softure-ai/db` URLs (`pglite://...`) and lists it in `serverExternalPackages`;
  no direct API use, so no code should move.
- Stored data: every e2e folder is removed in `e2e/prepare.ts` before migrating, the unit template lives in a per-run
  temp folder; only `.data/dev` carries over, covered by the README note.
- The #332 template globalSetup stays: the installed 0.1.18 global setup still only creates the folder (AI#1756 open).
