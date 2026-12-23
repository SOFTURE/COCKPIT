---
change_id: bump-softure-skills-0-51-1
title: "The project runs on @softure-ai/skills 0.51.1"
status: archived
roadmap_item: null
branch: claude/nice-hypatia-v39dct
created: 2026-12-23
updated: 2026-12-23
archived_at: 2026-12-23
---

## Intent
The project, its installed skills and its CI pins run on `@softure-ai/skills` 0.51.1, and `roadmap-sync` and
`context-doctor` check out with `actions/checkout` v7.0.1, as the owner ordered in cockpit issue #391.

## Context
0.51.1 moves the checkout pin its installer prints from v4.4.0 (Node.js 20, being withdrawn from the runners) to v7.0.1
(Node.js 24), still by full commit SHA.

## Constraints
- No release, tag, publish or deploy.
- The order names two places for the checkout pin: `roadmap-sync.yml` and the `context-doctor` job. The other jobs stay.

## Notes
- Frame skipped: the outcome is fixed by the cockpit issue.

## Done
`@softure-ai/skills` 0.51.1 installed, installer re-run, CI and roadmap-sync pins moved; both places check out with
`actions/checkout` v7.0.1. The doctor passes. No owner step.
