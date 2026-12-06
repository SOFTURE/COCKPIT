---
change_id: remove-digest-traces
title: "Remove the last traces of the digest mail"
status: archived
roadmap_item: null
branch: claude/nice-hypatia-gtxw9e
created: 2026-12-06
updated: 2026-12-06
archived_at: 2026-12-06
---

## Intent
Nothing in COCKPIT names the removed digest mail any more: no guard, test, setting, owner entry or product note
refers to the digest, its settings (`DIGEST_RECIPIENTS`, `DIGEST_AT`, `MAIL_FROM` and the mail secrets) or its
unsubscribe link. Summaries come on demand over MCP.

## Context
- Cockpit issue #296 (owner, 2026-12-06): remove the whole digest feature (CMP-12): code, worker job, settings and
  variables, unsubscribe link, tests, docs and `context/` entries, the mailing module too if only the digest used it;
  no backward compatibility; no release and no deploy.
- Change `remove-mail-sending` (archived 2026-12-02, commit 3ef3e50) already removed the code, the worker job, the
  unsubscribe page and route, the mailing module and the settings from the stack. What is left are guards and
  mentions (research.md).

## Constraints
- Migrations move forward only: `projects/0020` (drops the `digest` and `mailing` schemas) stays, with its test.
- Release history (`CHANGELOG.md`, archived changes and roadmaps) is history and stays.
- No release, tag, publish or deploy.

## Notes
- Frame skipped: the owner gave the outcome; research found only leftovers.

## Decisions (auto)
- The guards that assert the mail settings never come back (dry run, production-stack test, config test, public
  paths) go: with no backward compatibility they only keep the names alive. The exact secret list test still fails
  on any unknown secret.
- The settled owner entries CMP-12 and CMP-20 (the digest's mail settings) leave `roadmap-later.md`; their history
  stays in the archived change `remove-mail-sending`.
- The `production` environment's mail secrets and variables are out of the session's reach (HTTP 403): one owner
  entry in `roadmap-later.md` asks to delete them.
- Inbox test fixtures that quote a fictional project's "digest" entry stay: they are test data about watched
  projects, not COCKPIT's feature.

## Summary
The leftovers of the removed digest are gone: the dry run's and the tests' guards on the old mail settings, the
unsubscribe paths in the public-paths test, the settled owner entries CMP-12 and CMP-20, FR-12 in the PRD (v7), the
shape notes' digest lines and `mailing` in the project's package list. Migration `projects/0020` stays (forward-only).

## Done
- #296 settled by this change's pull request; no release, no deploy.
- Owner step: delete the unused mail secrets and variables from the `production` environment (owner entry in
  `foundation/roadmaps/roadmap-later.md`; the session cannot reach environment settings, HTTP 403).
