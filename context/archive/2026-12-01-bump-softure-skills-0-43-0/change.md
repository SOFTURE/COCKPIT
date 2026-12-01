---
change_id: bump-softure-skills-0-43-0
title: "The project runs on @softure-ai/skills 0.43.0"
status: archived
roadmap_item: null
branch: claude/nice-hypatia-x0bpee
created: 2026-12-01
updated: 2026-12-01
archived_at: 2026-12-01
---

## Intent
`@softure-ai/skills` moves from 0.42.1 to 0.43.0 (the newest published version), as cockpit issue #211 orders, and
`context/state.json` is regenerated with the new doctor in the same pull request.

## Context
0.43.0 raises the state contract to `schema_version: 3` (adds `chat_language` and owner fields per `owner_queue`
entry), adds a third language exception for owner fields to the rules block in `AGENTS.md`, and updates the installed
skills and scripts. The `context-doctor` CI job pins the same version.

## Constraints
- Nothing else changes (#211). No release, tag, publish or deploy.

## Notes
- Research skipped: the installer's diff and the regenerated state are the whole investigation.
- Frame skipped: the outcome is fixed by the cockpit issue.

## Decisions (auto)
- `context/state.json` is regenerated with `context_state.py write`: `schema_version` 3, `chat_language: "pl"`, and an
  `origin` on each of the 5 `owner_queue` entries; ids and texts unchanged.
- COCKPIT's own reader (`src/state/state-schema.ts`) accepts only `schema_version: 2`, so a project on 0.43.0 is refused
  by the scan. That is product work outside #211's scope: filed as #212, its own change.
- The doctor's new note `owner-entry-incomplete` (5 entries in `roadmap-later.md` without the new owner fields) is a
  note, not a failure; writing those fields is content work outside #211's scope.

## Done
Skills 0.43.0 installed; doctor green; `owner_queue` keeps its 5 entries (CMP-12, CMP-18, CMP-20, CMP-21, CT-10).
