# Research: remove-mail-sending

## Where mail lives today (master 204b2cd)
- **Digest (FR-12).** Module `modules/digest/` (schema `digest`, table `digests`, migration `0001`, health probe);
  `src/digest/*` (snapshot, compare, render, run, handler, queue, settings); the `digest` queue and its daily
  schedule in `softure.config.ts`; the handler in `src/jobs/handlers.ts`; copy under `digest` in `messages/en.ts` and
  `messages/pl.ts`; tests in `tests/digest/` and `tests/locale/polish-surfaces.test.ts`.
- **Mailing module.** `mailing({ from, provider: resend() })` in `softure.config.ts`, its Polish copy
  `messages/packages/mailing-pl.ts`, its schema `mailing` (suppressions, campaigns, deliveries, functions and views),
  the dependency `@softure-ai/mailing` in `package.json`.
- **Unsubscribe.** `app/unsubscribe/page.tsx`, `app/api/mailing/unsubscribe/route.ts`; both in `PUBLIC_PATHS`
  (`src/security/public-paths.ts`) and in `deploy.json` `publicPaths`; `/unsubscribe` is the rendered page that
  `deploy.json` `verify` reads; e2e `e2e/unsubscribe.spec.ts`, the Polish check in `e2e/polish.spec.ts`, the
  secrets in `e2e/fixtures.ts` and `playwright.config.ts`.
- **Invitations (FR-16).** `src/team/invitation-sender.ts` (mail in production, console elsewhere), wired as
  `auth({ invitations: { send } })`; the Invite tab on `app/(app)/settings/team/page.tsx` (auth's `InvitationPanel`);
  tests `tests/team/invitation-mail.test.ts`, the invitation cases of `tests/team/members.test.ts`, three e2e cases in
  `e2e/team.spec.ts`. The e2e teammate is created by `e2e/prepare.ts` with `createTestAccount`, not by an invitation.
- **Deploy.** `docker/prod/docker-compose.yml` (app and worker: `MAIL_FROM`, `RESEND_API_KEY`,
  `MAILING_UNSUBSCRIBE_SECRET(_PREVIOUS)`, `SOFTURE_EMAIL_KEY_SECRET`, `DIGEST_RECIPIENTS`, `DIGEST_AT`),
  `.github/workflows/deploy.yml` (env and `secret-names`), `scripts/deploy-dry-run.sh` (sets and checks them),
  `tests/deploy/production-stack.test.ts`.
- **Docs and comments.** README (team, language, digest mail, the settings table, "The digest in production",
  verify), `proxy.ts`, `src/overview/build-overview.ts`, `src/status/project-status.ts`, `ops/grafana/*`
  descriptions, the PRD (FR-12, FR-16, G-5, users, access).

## Package facts
- `@softure-ai/auth`: `invitations.send` unset turns invitations off (`options.js`); `mailing` is an optional peer and
  only `@softure-ai/auth/mailing` imports it; `routes.invitations` is optional.
- `@softure-ai/db`: each migration file runs in its module's schema with `search_path` set; the ledger is
  `softure.migrations`; nothing checks ledger rows of a module no longer configured.
- `@softure-ai/jobs`: a schedule or queue removed from the config stays in its tables and is ignored (README).
- `@softure-ai/deploy` verify: routes must be in `publicPaths`; `/icon` is public and rendered by the app (PNG).

## Risks
- A database migrated by master keeps the `digest` and `mailing` schemas and their ledger rows: the new
  `projects/0020` drops both schemas and deletes their ledger rows, so a later re-add starts clean.
- The deploy verify loses its rendered page: `/icon` (an image the app renders, `content-type: image/png`) replaces
  `/unsubscribe`. The edge bypass for `/unsubscribe` may stay in Cloudflare; it then reaches a 404, nothing more.
