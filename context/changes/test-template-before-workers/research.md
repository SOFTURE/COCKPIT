# Research: test-template-before-workers

## Today
- `tests/support/test-context.ts` `createTestContext` calls `createTestDatabase(config.modules)` (one module set for
  the whole suite); 49 files call it in `beforeEach`.
- `@softure-ai/db` 0.1.17 `createTestDatabase`: loads a template data folder into a new PGlite; the template comes
  from the run folder (`SOFTURE_DB_TEST_TEMPLATES`, content-hash name) or is migrated in the calling worker and stored.
- `@softure-ai/db/testing/global-setup`: creates the folder only; nothing is built before the workers start.

## Measurement (full `vitest run`, 225 files, 4 workers, 4 cores; time of each `createTestDatabase` call)
- Idle, master: the first call of the first three files 3.0–3.1 s (three parallel migrations:
  `tests/mcp/broadcast-tool.test.ts`, `tests/mcp/server.test.ts`, `tests/scan/scan-projects.test.ts`); others ≤ 0.8 s.
- 4 extra busy-loop processes (2x oversubscription), master: the same three files 5.1–5.3 s; others ≤ 1.4 s.
- Same load, template built in `globalSetup`: max 1.36 s over 360 calls; no call near the hook budget.
- A pre-push hook adds more load (other gates), so the first-wave call crosses 10 s: the reported failure.

## Risks
- `globalSetup` runs in the main process through Vite: `softure.config.ts` imports load there (checked: it runs).
- Template names hash migration folders, so the main process and the workers agree on the name (checked: the workers
  read it, no second build).
