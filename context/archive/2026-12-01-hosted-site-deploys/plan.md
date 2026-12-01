# Plan: hosted-site-deploys

## Approach
1. `deploy-state.ts`: optional `platform: { name, siteUrl | null }` on `DeployState` (stored reads without it stay
   valid); unknown reasons `deployments_unreadable`, `deployments_invalid`.
2. `src/adapters/deploy/read-platform-deploys.ts` (new): reads the forge deployments, keeps production ones, reads
   statuses newest first (at most 5) until a `success`; maps the newest one to `last` (success → passed, failure/error
   → failed, other → running; version = short commit; url = `log_url ?? target_url ?? environment_url`, https only)
   and the first success to `production` (short commit, status time) and `platform` (name from the creator login:
   known platform bots by name, else the login without `[bot]`; `siteUrl` = its `environment_url`). No production
   deployment → `absent`; `refused`/`unauthorized`/`not_found` → `absent`; 429 → `rate_limited`; other failures →
   `unknown`.
3. `readDeploy`: when the deploy workflow is missing or never ran, returns the platform read.
4. UI: `DeploysList` platform row (platform badge instead of the release badge; no merged/secrets lines);
   `DeployDetails` platform cards (production card: "Open the site" link; last card: no verify step, "Open the
   deployment"). Messages `en`/`pl`; page descriptions mention hosting platforms.
5. Docs: README token permissions; PRD v5 (FR-17 acceptance, NFR-5); CHANGELOG.

## Key decisions
- Forge deployments, not a platform API: no new secret, works for any platform whose git integration writes
  deployments.
- A missing permission is `absent`, not `unknown`: twelve projects without a platform must not turn the Deploys page
  into errors.

## Phase 1: Platform deploys
- Files: `src/adapters/deploy/{deploy-state,read-deploy,read-platform-deploys,deploys-list,deploy-details}.ts(x)`,
  `messages/en.ts`, `messages/pl.ts`, `e2e/fake-forge.ts`, `e2e/deploy.spec.ts`, `tests/adapters/**`, README, PRD,
  CHANGELOG.
- TDD for the read; test-after for the view and the e2e.
- Done when: the tests named in change.md pass; every gate and the full e2e are green.

## Progress

> `- [ ]` pending, `- [x]` done. A phase ends with ` — <commit sha>` on its done items. Never rename items.

### Phase 1: Platform deploys

#### Automated
- [x] 1.1 Platform read: live = newest successful production deployment, failed newer one, previews ignored, workflow wins, refused is absent, rate limit, invalid answer, https links only — 1851a45
- [x] 1.2 View: Deploys row and Production cards for a platform state with exact text and links — 1851a45
- [x] 1.3 E2e: a platform-deployed project on the Deploys page and its Production tab, at 1280 and 390 px — 1851a45
- [x] 1.4 Gates green: typecheck, lint, unit, e2e — 1851a45 (verified by agent: typecheck, lint, 1235 unit, full e2e 142 passed)

#### Manual
- [x] 1.5 Screenshots at 1280 and 390 px, light and dark, of the Deploys page and the Production tab inspected (evidence store) — 1851a45 (verified by agent: cockpit/evidence/hosted-site-deploys/01-production-tab, 02-deploys-row at 1280/390 light/dark)
