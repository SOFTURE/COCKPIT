# Plan: remove-mail-sending

## Approach
1. **App.** `softure.config.ts` drops `mailing(...)`, `digest()`, the `digest` queue and schedule and the invitation
   sender (`auth` keeps `registrationClosed` and the team routes; invitations are off without `send`). Delete
   `modules/digest/`, `src/digest/`, `src/team/invitation-sender.ts`, `app/unsubscribe/`, `app/api/mailing/`,
   `messages/packages/mailing-pl.ts`; drop the `digest` copy and the Invite copy from the dictionaries; the team page
   shows the members only, with a hint that the operator adds an account. `@softure-ai/mailing` leaves
   `package.json` and the lockfile.
2. **Database.** `modules/projects/migrations/0020_drop_digest_and_mailing.sql`: `DROP SCHEMA IF EXISTS digest
   CASCADE`, `DROP SCHEMA IF EXISTS mailing CASCADE`, and their rows in `softure.migrations`. A test migrates a
   database the way master left it (with both schemas), applies the new file and finds neither schema nor ledger row.
3. **Public paths and deploy.** `/unsubscribe` and `/api/mailing/unsubscribe` leave `PUBLIC_PATHS` and `deploy.json`;
   verify reads `/api/health` and `/icon` (`content-type: image/png`). The mail names leave the compose file, the
   deploy workflow and the dry run.
4. **Tests.** Delete the digest, unsubscribe and invitation-mail tests; members tests keep remove and naming; new
   config test: no `digest` or `mailing` module, no digest queue, no invitation sender. E2E: team spec drops the three
   invitation cases and checks the members screen has no Invite; polish spec drops the unsubscribe page and the
   invite route.
5. **Docs and context.** README, PRD v6 (FR-12 removed, FR-16 modified), CHANGELOG, comments that name the digest;
   owner entry CMP-12 (`oq-fa24ed88ed`) ticked declined in `roadmaps/roadmap-later.md`; `state.json` regenerated.

## Key decisions
- The drop migration lives in `projects` (the module that keeps COCKPIT's own tables): a removed module cannot ship
  its own forward migration.
- Teammates stay (FR-16 members and remove); only the mailed invitation goes. Adding a person is the operator's
  `create-account`, as for the owner.

## Phase 1: Remove mail

- Files: listed in Approach.
- Mode: test-after (removal); the migration test first.
- Done when: gates green (typecheck, lint with the language scan, test); `grep` finds no `digest`, `mailing`,
  `unsubscribe`, `RESEND`, `MAIL_FROM` outside `context/`, the CHANGELOG history and the watched-project fixtures;
  `npm run build && npm run e2e` green on a fresh database; the dry run passes in CI; every CI job green.

## Progress

> `- [ ]` pending, `- [x]` done. A phase ends with ` — <commit sha>` on its done items. Never rename items.

### Phase 1: Remove mail

#### Automated
- [x] 1.1 Migration `projects/0020` with its test (both schemas and ledger rows gone on a database master migrated) — 3ef3e50
- [x] 1.2 App, deploy, docs and tests without mail; grep clean (left: migration history comments, `KEY_PACKAGES` of watched projects, fixtures of watched projects, auth's Polish dictionary) — 3ef3e50
- [x] 1.3 Gates green: typecheck, lint (language scan), test (183 files, 1352 tests) — 3ef3e50
- [x] 1.4 Build and full e2e green on a fresh database (147/147, 2 workers) — 3ef3e50
- [x] 1.5 Pull request CI green (gates, e2e, deploy-dry-run, cli-package, context-doctor), checked on the final head before the merge; the first run on 4bf0bb8 failed only context-doctor (state-stale, fixed by this archive) — 4bf0bb8
