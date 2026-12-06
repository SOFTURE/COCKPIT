# Research: drop-digest-leftovers

Master 798fc13, 2026-12-06.

## What exists today
Change `remove-mail-sending` (archived 2026-12-02, shipped in v2026.12.03) removed the digest module, its worker
queue and schedule, `/unsubscribe` and `/api/mailing/unsubscribe`, `@softure-ai/mailing` from `package.json`,
mailed invitations, and dropped the `digest` and `mailing` schemas (`projects/0020`). The lockfile keeps
`@softure-ai/mailing` only as an optional peer of `@softure-ai/auth` (not installed as a dependency of COCKPIT).

A grep for `digest|mailing|MAIL_FROM|DIGEST_|RESEND|unsubscribe` outside history finds:
- Guards for the removed settings: `tests/config.test.ts` ("sends no mail"), `tests/deploy/production-stack.test.ts`
  (`REMOVED_MAIL_NAMES` and its test), `scripts/deploy-dry-run.sh` (the "no mail setting" block),
  `tests/security/public-paths.test.ts` (the removed unsubscribe paths). The production-stack test already pins the
  exact set of secret and variable names the compose file and the deploy workflow carry, so a returning mail setting
  still fails a test without the separate guard.
- Notes: `softure.config.ts` and `app/(app)/settings/team/page.tsx` comments, `README.md` (three lines),
  `AGENTS.md` ("mailing" in the list of packages to build on), `context/foundation/shape-notes.md` (value 4, the
  mailing module line), `context/foundation/prd.md` (FR-12 row and section, G-5, access and FR-16 notes),
  `context/foundation/roadmaps/roadmap-later.md` (settled CMP-12 and CMP-20).
- Not COCKPIT's mail, kept: `KEY_PACKAGES` lists `@softure-ai/mailing` among the versions COCKPIT shows for watched
  projects; `messages/packages/auth-pl.ts` must hold every key of the auth package's dictionary; the Grafana contact
  point `COCKPIT · mail` is Grafana's alert mail; fixtures with fictional "mail provider" entries of watched projects;
  `ops/` and `.github/` name no mail setting.
- The GitHub `production` environment may still hold `SOFTURE_EMAIL_KEY_SECRET` (set by the owner) and possibly
  other mail values; a cloud session cannot list or delete environment secrets (HTTP 403 from the proxy).
