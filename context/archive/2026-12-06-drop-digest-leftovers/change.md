---
change_id: drop-digest-leftovers
title: "The digest leaves no trace in COCKPIT: its absence guards, doc notes and settled owner entries are gone"
status: archived
roadmap_item: null
branch: claude/project-thread-ohcc7m
created: 2026-12-06
updated: 2026-12-06
archived_at: 2026-12-06
---

## Intent
Nothing in the live app, its tests, deploy scripts, docs or living `context/` files names the digest mail (FR-12,
CMP-12), its settings or the mailing module any more. Change `remove-mail-sending` (2026-12-02) already removed the
code, the worker job, the unsubscribe page and route, the module and the schemas; what is left are guards that assert
the removed settings stay absent, comments and doc lines that say "COCKPIT sends no mail", the FR-12 stub in the PRD,
the digest line in the shape notes and the settled CMP-12 and CMP-20 entries in the later roadmap.

## Context
Cockpit issue #296 (opened by the owner, 2026-12-06): remove the digest completely (code, worker job, settings and
variables `DIGEST_RECIPIENTS`, `DIGEST_AT`, `MAIL_FROM` and related secrets if nothing else uses them, the
unsubscribe link, tests, docs, `context/` entries: CMP-12 in the later roadmap and every mention), and the mailing
module if only the digest used it. No backward compatibility. No release, no deploy.

## Constraints
- Forward-only migrations: `projects/0020_drop_digest_and_mailing.sql` and its test stay (production applied it).
- History stays as written: `CHANGELOG.md`, `context/archive/`, `context/foundation/archive/` and the PRD's version
  history record what shipped and are not rewritten.
- Every CI job green before the merge; e2e untouched and as stable as it is.
- No release, tag, publish or deploy.

## Notes
- Frame skipped: the owner gave the outcome in #296 and the lookup confirmed the feature itself is already gone.
- Archived 2026-12-06: no live file names the digest; history and migration `projects/0020` kept.

## Done
- The digest's guards, notes, PRD FR-12 and the settled CMP-12 and CMP-20 entries are gone (cockpit issue #296).
- Owner step: delete the leftover mail values in the GitHub `production` environment (in the later roadmap's owner
  decisions).
