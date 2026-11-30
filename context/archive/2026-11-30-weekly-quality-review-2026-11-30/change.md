---
change_id: weekly-quality-review-2026-11-30
title: "Weekly code quality and security review (2026-11-30)"
status: archived
roadmap_item: null
branch: claude/nice-hypatia-m0ok77
created: 2026-11-30
updated: 2026-11-30
archived_at: 2026-11-30
---

## Intent
The owner's cockpit issue #175 orders a review pass for code quality and security, then the fixes, then another pass,
until no suggestion is left in this project. Gaps in the shared `@softure-ai/*` packages are filed as issues in
SOFTURE/AI and not implemented here; the owner decides when they come in.

## Context
Baseline on `master` a76dece: typecheck, lint (with the language scan), 984/984 unit tests and `npm audit` (0
vulnerabilities) green. Three read-only review passes ran in parallel: security (auth, routes, MCP, forge, routines,
CLI, container), backend quality (modules, scan, forge, scheduled tasks, roadmap, decisions) and UI quality
(`app/(app)`, shell, project page, inbox, routines, broadcast, messages). Their verified findings are in
`research.md`.

## Constraints
- No release, tag, publish or deploy (the issue gives no such word).
- No change to `@softure-ai/*` code; package gaps go to SOFTURE/AI as issues.
- No loosened test, guard or hook.

## Notes
- Frame skipped: the outcome (fix what the review finds) is fixed by the owner's issue.
- Package issues for SOFTURE/AI (auth `createAuthGuard` over-trust; theme-notion responsive control size) were not
  filed: this run may not touch another repository; their texts went to the owner in the main chat.
- Archived 2026-11-30: four review passes, every repo finding fixed; the last pass found nothing.

## Done
- Security, correctness and quality fixes in f655e09, b3d9f4e, 5f2311c, ee5dcd6, 76b11f8; unit 995/995, e2e 129/129
  locally; cockpit issue #175.
