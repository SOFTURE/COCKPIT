# Plan: roadmap-sync-push-check

## Approach
Merge an open change (PR #350), check that the sync pushed `context/state.json` with the deploy key and that CI ran
on that commit; then archive the change in a second pull request, which makes the sync push once more.

## Phase 1: Two sync pushes on master

- Files: `context/changes/roadmap-sync-push-check/` only.
- Done when: both merges are followed by a `docs(roadmap): sync after merge` commit on master, its `roadmap-sync`
  run is green and `ci` (with `context-doctor`) is green on it.

## Progress

> `- [ ]` pending, `- [x]` done. A phase ends with ` — <commit sha>` on its done items. Never rename items.

### Phase 1: Two sync pushes on master

#### Automated
- [x] 1.1 First push: PR #350 merged as bd63e46; the first sync was refused while the `MASTER` ruleset had no bypass
  actor (run 50070127198, GH013); after the owner saved "Deploy keys" (Always allow), the sync pushed 9041217
  (github-actions[bot], `docs(roadmap): sync after merge: context/state.json`), roadmap-sync run 50071799202 green,
  ci run 50071799213 green (gates, e2e, deploy-dry-run, cli-package, context-doctor) — 9041217
- [x] 1.2 Second push: recorded on the archived change after this pull request merges (evidence in its pull request
  and in the thread) — 9041217
