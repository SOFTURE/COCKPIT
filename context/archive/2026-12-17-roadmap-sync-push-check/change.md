---
change_id: roadmap-sync-push-check
title: "Prove the roadmap sync pushes to master with the deploy key"
status: archived
roadmap_item: null
branch: claude/project-thread-i22h4x
created: 2026-12-17
updated: 2026-12-17
archived_at: 2026-12-17
---

## Intent
Prove on master that the `roadmap-sync` workflow pushes its sync commit with the deploy key
(`worktree.syncPush: "deploy-key"`, PR #349), as the owner asked for a test change. This open change makes
`context/state.json` on master stale after the merge (a new entry under `open_changes`), so the sync has a commit
to push; a second pull request archives it, which makes the sync push once more.

## Context
- The deploy key and the secret `ROADMAP_SYNC_DEPLOY_KEY` are in place (owner, 2026-12-17); a dispatched run checked
  out master over SSH and found nothing to sync.

## Constraints
- Only `context/` changes; no release, tag, publish or deploy.

## Notes
- Research and frame skipped: the change only exercises the workflow merged in #349.

## Done
The `roadmap-sync` workflow pushes its sync commit to the protected master with the deploy key: after PR #350 it
pushed 9041217 and `ci` ran green on it. Archiving this change makes it push once more.
