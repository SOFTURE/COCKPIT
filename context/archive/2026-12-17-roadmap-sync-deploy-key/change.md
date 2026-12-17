---
change_id: roadmap-sync-deploy-key
title: "The roadmap sync pushes to the protected master with a deploy key"
status: archived
roadmap_item: null
branch: claude/project-thread-i22h4x
created: 2026-12-17
updated: 2026-12-17
archived_at: 2026-12-17
---

## Intent
The `roadmap-sync` workflow's sync commit reaches master again. master's ruleset `MASTER` requires status checks and
GitHub Actions cannot be a ruleset bypass actor, so the `GITHUB_TOKEN` push is refused. The owner added "Deploy keys"
(Always allow) to the ruleset's bypass list and asked for both setups in the common package; this project uses the
protected one.

## Context
- `@softure-ai/skills` 0.46.0 (SOFTURE/SKILLS#128) adds `worktree.syncPush`: `"token"` (default) or `"deploy-key"`;
  the installer prints the deploy-key workflow and the doctor's `roadmap-sync-push` checks it.
- A deploy-key push starts the push workflows itself, so `ci.yml` runs on the sync commit without a dispatch.
- The cloud session's proxy refuses the deploy keys and Actions secrets API, so the key and the secret are the owner's.

## Constraints
- No release, tag, publish or deploy of COCKPIT.
- Every action stays pinned to a full commit SHA (`tests/ci/actions-pinned-to-sha.test.ts`).
- The private key never passes through a session or the chat: the owner makes the key pair on their own machine.

## Notes
- Research skipped: the package change (SOFTURE/SKILLS#128), the workflow and the ruleset are the whole investigation.
- Frame skipped: the outcome is fixed by the owner's order.

## Decisions (auto)
- The workflow is the 0.46.0 installer's deploy-key text with `actions/checkout` pinned to the SHA the other
  workflows use (v4.4.0).
- `ci.yml` keeps `workflow_dispatch:` (manual runs), without the comment that tied it to the sync.
- The guard test checks the deploy-key secret, `syncPush`, read-only permissions and no dispatch.

## Done
The `roadmap-sync` workflow pushes its sync commit to master over SSH with the write deploy key in the secret
`ROADMAP_SYNC_DEPLOY_KEY` (`worktree.syncPush: "deploy-key"`, `@softure-ai/skills` 0.46.0), which the `MASTER`
ruleset lets bypass its required checks; the push starts `ci.yml` itself. Doctor clean, gates green.
Owner step: make the key pair on your machine (`ssh-keygen -t ed25519 -N "" -C roadmap-sync -f roadmap-sync`), add
`roadmap-sync.pub` at https://github.com/SOFTURE/COCKPIT/settings/keys/new with "Allow write access", store the
private key file as the Actions secret `ROADMAP_SYNC_DEPLOY_KEY` at
https://github.com/SOFTURE/COCKPIT/settings/secrets/actions/new, then delete both key files.
