---
change_id: remove-node-20-actions
title: "No workflow action runs on Node.js 20"
status: archived
roadmap_item: null
branch: claude/project-thread-9nu5zm
created: 2026-12-23
updated: 2026-12-23
archived_at: 2026-12-23
---

## Intent
No GitHub Actions run of this repository carries the "Node.js 20 is deprecated" warning: every action the workflows use
targets Node.js 24, still pinned to a full commit SHA.

## Context
The follow-up of `bump-softure-skills-0-51-1` (#391, PR #392), which moved `actions/checkout` to v7.0.1 in `roadmap-sync`
and `context-doctor` only and left the other jobs out of its scope.

## Constraints
- No release, tag, publish or deploy; `publish-cli` is not run to test it.
- Each SHA is checked against its upstream tag.

## Notes
- Frame skipped: the outcome is a warning GitHub prints by name.

## Done
Every action in `ci` and `publish-cli` runs on Node.js 24: checkout v7.0.1, setup-node v7.2.0, upload-artifact v7.0.2.
The pull request's `ci` run 51342070897 is green with no Node.js 20 annotation. A test keeps one pin per action. No owner step.
