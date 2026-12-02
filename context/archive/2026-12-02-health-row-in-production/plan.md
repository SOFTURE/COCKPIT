# Plan: health-row-in-production

## Approach
Make the health a first `DetailTable` row (`key: "health"`, label `copy.label`, value: the badge and the muted hint
on one line that wraps on a phone), drop the separate heading, badge and paragraph. Unit tests lock the row order
and content; the e2e health spec keeps passing and produces before/after screenshots at 1280 and 390 px, light and dark.

## Phase 1: Health as a row

- Files: `src/adapters/observability/health-chip.tsx`, `tests/adapters/health-details.test.tsx`.
- Mode: TDD (unit tests red first).
- Contract: `HealthDetails` renders one `DetailTable` whose rows are, in order, `health` (when health is not none),
  `health-source` (when the origin is known), `log-errors` (when log errors are given); no `<h2>`; the region keeps
  `aria-label` = `copy.label`.
- Done when: unit tests cover healthy, unhealthy, unknown (hint text in the row), none with log errors only (no
  health row), and the row order; typecheck, lint, test and e2e (`health.spec.ts`, `health-folder.spec.ts`) green;
  screenshots before/after looked at.

## Progress

> `- [ ]` pending, `- [x]` done. A phase ends with ` — <commit sha>` on its done items. Never rename items.

### Phase 1: Health as a row

#### Automated
- [x] 1.1 Unit tests for the health row red first (3 failed), then green (`tests/adapters/`, 181/181) — ab05498
- [x] 1.2 Gates green: typecheck, lint, test (1370/1370), e2e `health`, `health-folder`, `deploy` (8/8); `npx softure-skills doctor` OK — ab05498
- [x] 1.3 Before/after screenshots at 1280 and 390 px, light and dark, looked at: project files `cockpit/health-row-in-production/01..16-*.webp` — ab05498
