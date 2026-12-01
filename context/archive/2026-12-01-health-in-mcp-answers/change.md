---
change_id: health-in-mcp-answers
title: "Health in the MCP answers"
status: archived
roadmap_item: GH-3
branch: claude/project-thread-deq17j
created: 2026-12-01
updated: 2026-12-01
archived_at: 2026-12-01
---

## Intent
`get_overview` and `get_project` answer each project's `health` as the panel shows it: `none`, `healthy` (with the rule count), `unhealthy` (with the firing rule titles) or `unknown` (with the reason code), plus the source once GH-1 stores it. The tool descriptions in `messages/*` mention health. Titles of firing rules come from Grafana: they stay inside the untrusted-data markers like every other value read from the projects.

## Context
The roadmap item (grafana-health), verbatim:

### GH-3: Health in the MCP answers
- **Change ID:** `health-in-mcp-answers`
- **Status:** ready
- **Outcome:** `get_overview` and `get_project` answer each project's `health` as the panel shows it: `none`, `healthy`
  (with the rule count), `unhealthy` (with the firing rule titles) or `unknown` (with the reason code), plus the source
  once GH-1 stores it. The tool descriptions in `messages/*` mention health. Titles of firing rules come from Grafana:
  they stay inside the untrusted-data markers like every other value read from the projects.
- **Prerequisites:** —
- **Touches (estimate):** `src/mcp/answers.ts`, `messages/en.ts`, `messages/pl.ts` (MCP tool descriptions),
  `tests/mcp/**`.
- **Size:** S
- **Unknowns:**
  - None: `OverviewRow.health` already holds the view (`src/overview/build-overview.ts`); the answer maps it.
- **Tests:** answers for each health kind, exact JSON; `get_project` of an unhealthy project lists the firing titles;
  a title with an instruction stays text inside the markers; the existing MCP answer tests stay green.
- **Risk:** low; the answer shape grows by one field, existing clients ignore it.
- **Baseline:** today the MCP answers carry no health (memory: "CMP-21 health not in MCP answers"); after: both read
  tools do.
- **PRD refs:** FR-13, FR-17 (F-1)
- **Input:** context/changes/health-in-mcp-answers/change.md

Owner input (2026-12-01, translated): "I did not know we were building this feature. Check whether we have it
covered. If we do, prepare the whole base to connect it with the project, and I will generate the token tomorrow."
The coordinator's brief: errors, alerts and logs per watched project, read with `GRAFANA_TOKEN`; this reverses the
owner's "no" on CMP-21 (#220).

Findings of the roadmap run (2026-12-01, master 64d1617):
- `toProjectAnswer` (`src/mcp/answers.ts`) answers `project, status, brokenReasons, read, numbers, release, ci,
  qualityReview, doctor`; no `health`, although `OverviewRow.health` holds a `HealthView`.
- Project memory names the gap: "CMP-21 health not in MCP answers".

## Constraints
- Owns (estimate): `src/mcp/answers.ts`, `messages/en.ts`, `messages/pl.ts` (MCP tool descriptions), `tests/mcp/**`.
- `messages/en.ts` and `messages/pl.ts` are shared: add keys only inside this item's own block.
- No real names of watched projects, people or hosts in the repository (AGENTS.md, open source).
- Read-only toward Grafana: no write call to it.

## Notes
- `frame` skipped: the outcome is a one-field mapping of a view that already exists; nothing to challenge.

## Done
- `get_overview` and `get_project` answer each project's `health` (none, healthy with rules, unhealthy with firing
  titles, unknown with reason), the panel's view passed through, so GH-1's source arrives with it.
