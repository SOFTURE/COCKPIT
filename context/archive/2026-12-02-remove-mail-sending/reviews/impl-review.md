# Implementation review: remove-mail-sending

Reviewed 2026-12-02 against plan.md and change.md. Mode: autonomous (decided, not asked).

## Verdict
Approve. The diff removes every mail path the plan names, keeps teammates (members and remove), and moves the deploy
verify to another public route the app renders. No drift from the plan.

## Dimensions
- Plan drift: none. Every Approach point is in the diff; F-1 and F-2 of the plan review applied as decided.
- Correctness: `auth` runs without `invitations.send` (invitations off, `auth.invitations_unavailable`); the jobs
  config has no digest queue or schedule; the worker's handlers match the schedules (config test).
- Migration: `projects/0020` is idempotent (`IF EXISTS`), forward-only, and tested on a database shaped like
  production (both schemas with a table, index, function and view, and their ledger rows) and on a fresh one.
- Tests: deleted only tests of removed features; new: config sends no mail, compose and deploy workflow carry no mail
  name, the removed unsubscribe paths are behind the session, verify's routes are public, the team screen has no
  Invite. E2E team and Polish specs updated; the Polish phrase check still covers every remaining dictionary.
- Security: two public paths fewer; no new endpoint.
- Patterns: the team page drops its one-tab tab bar for one section card, as Settings uses.

## Findings
- None open.

## Decisions (auto)
- The Cloudflare Access bypass entries for `/unsubscribe` and `/api/mailing/unsubscribe` may stay on the edge: they
  now reach the app's session guard, which sends a visitor to the login page, so nothing is exposed; the next `softure-host app add` run
  aligns them with `deploy.json`.
- The mail secrets left in the `production` environment are no longer read; removing them is optional and not
  tracked as an owner step.
