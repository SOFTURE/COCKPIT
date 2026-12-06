# Research: remove-digest-traces

## What is left after `remove-mail-sending`
Search for `digest|DIGEST_|MAIL_FROM|unsubscribe|mailing` outside `node_modules`, `.claude` and archives:
- `scripts/deploy-dry-run.sh`: a step that asserts no mail setting reaches the app or the worker.
- `tests/deploy/production-stack.test.ts`: `REMOVED_MAIL_NAMES` and the test that the compose file and the deploy
  workflow never name them. The exact secret-name list test stays and covers any new secret.
- `tests/config.test.ts`: "sends no mail" checks for a `digest` module and digest queues.
- `tests/security/public-paths.test.ts`: `/unsubscribe` and `/api/mailing/unsubscribe` kept behind the session.
- `context/foundation/roadmaps/roadmap-later.md`: settled entries CMP-12 (turn the digest on) and CMP-20 (needs the
  digest's mail settings).
- `context/foundation/prd.md`: FR-12 row and section "removed in v6", G-5 note.
- `context/foundation/shape-notes.md`: "mail digest" element and the `@softure-ai/mailing` module line.
- `AGENTS.md` (project part): `mailing` in the list of packages to build on.

## Stays
- `modules/projects/migrations/0020_drop_digest_and_mailing.sql` and its test: production applied it (release
  v2026.12.05-2 carries it); a forward-only ledger must keep the file.
- `src/adapters/packages/packages-state.ts` `KEY_PACKAGES`: `@softure-ai/mailing` is a package watched projects
  use; COCKPIT shows its version for them, unrelated to the digest.
- `README.md` line on SOFTURE/AI: names the package family generically.
- `CHANGELOG.md`, `context/archive/**`, `context/foundation/archive/**`: history.
- Code, worker job, compose file, deploy workflow: no mail name left (grep empty).

## Secrets
`gh api repos/SOFTURE/COCKPIT/environments/production/secrets` and `/variables` answer HTTP 403 through the session's
proxy, so the session cannot list or delete them.
