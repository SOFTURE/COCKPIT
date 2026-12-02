---
change_id: doctor-codes-from-job-log
title: "A failing doctor names its failure codes when only Actions: read reaches the project"
status: archived
roadmap_item: null
branch: claude/project-thread-lc989b
created: 2026-12-02
updated: 2026-12-02
archived_at: 2026-12-02
---

## Intent
A watched project whose token cannot read check runs (a fine-grained token: no Checks permission exists for it) still
shows which failure codes its context doctor reports, read from the `context-doctor` job's log through the Actions API.

## Context
Today the doctor result comes from the `context-doctor` check run and its `context-doctor failure codes` annotation
(`src/doctor/read-doctor.ts`). When the checks API is refused, the result falls back to the jobs of the workflow runs
at the branch head (Actions: read) and the codes are unknown: the overview says the doctor fails, not why (CMP-7,
SOFTURE/SKILLS#68). The doctor of `@softure-ai/skills` already writes the same list as one plain line of the job log,
`context-doctor failure codes: <code> (<count>), ...` (`doctor.py` `report_to_ci`), and the skills' own
`portfolio --source api` reads it from `GET /repos/{owner}/{repo}/actions/jobs/{job_id}/logs`. The owner approved
reading it (2026-12-02: "COCKPIT may read from the job log, that fits"). The watched projects' tokens already hold
Actions: read.

## Constraints
- Read-only toward watched repositories (AGENTS.md): one more GET per failing project per scan, no write.
- The token never leaves the forge's API host: the logs endpoint redirects to a signed blob URL on another host.
- No release, tag, publish or deploy.

## Notes
- Frame skipped: the outcome and the source are fixed by the owner's word and the skills' log line.
- Archived 2026-12-02: a failing doctor names its codes from the job log when check runs cannot be read.

## Decisions (auto)
- The project history's doctor tab (findings with files, from the annotations) stays as it is: the log line carries
  codes and counts only, not the findings' files.
- When the checks API answers but the failing run's codes annotation is missing or unreadable, the log of the same
  run is read too (a GitHub Actions check run's id is its job's id).

## Done
A failing `context-doctor` now carries its failure codes from the job log's plain codes line when the checks API is
refused or the run has no readable codes annotation (Actions: read only). Unit and e2e tests green (e2e 152/152). No
owner step; rides the next release.
